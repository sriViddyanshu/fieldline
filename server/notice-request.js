function requestError(message, status = 400) {
  return Object.assign(new Error(message), { status });
}

function extractDispositionParameter(disposition, parameter) {
  const match = disposition.match(new RegExp(`(?:^|;)\\s*${parameter}="((?:\\\\.|[^"])*)"`, "i"));
  return match?.[1].replace(/\\(.)/g, "$1");
}

export function parseNoticeMultipart(buffer, boundary) {
  const boundaryMarker = Buffer.from(`--${boundary}`);
  const delimiter = Buffer.from(`\r\n--${boundary}`);
  if (!buffer.subarray(0, boundaryMarker.length).equals(boundaryMarker)) {
    throw requestError("Malformed multipart request.");
  }

  const fields = {};
  let attachment = null;
  let cursor = boundaryMarker.length;
  while (true) {
    if (buffer.subarray(cursor, cursor + 2).equals(Buffer.from("--"))) {
      cursor += 2;
      if (buffer.subarray(cursor).equals(Buffer.from("\r\n"))) cursor += 2;
      if (cursor !== buffer.length) throw requestError("Malformed multipart request.");
      break;
    }
    if (!buffer.subarray(cursor, cursor + 2).equals(Buffer.from("\r\n"))) {
      throw requestError("Malformed multipart request.");
    }
    cursor += 2;
    const headerEnd = buffer.indexOf(Buffer.from("\r\n\r\n"), cursor);
    if (headerEnd < 0) throw requestError("Malformed multipart request.");
    const headers = {};
    for (const line of buffer.subarray(cursor, headerEnd).toString("latin1").split("\r\n")) {
      const separator = line.indexOf(":");
      if (separator <= 0) throw requestError("Malformed multipart request headers.");
      const name = line.slice(0, separator).trim().toLowerCase();
      if (Object.hasOwn(headers, name)) throw requestError("Duplicate multipart request header.");
      headers[name] = line.slice(separator + 1).trim();
    }
    const disposition = headers["content-disposition"] || "";
    if (!/^form-data(?:;|$)/i.test(disposition)) throw requestError("Malformed multipart content disposition.");
    const name = extractDispositionParameter(disposition, "name");
    if (!name) throw requestError("Every multipart field must have a name.");
    const fileName = extractDispositionParameter(disposition, "filename");
    const bodyStart = headerEnd + 4;
    const nextDelimiter = buffer.indexOf(delimiter, bodyStart);
    if (nextDelimiter < 0) throw requestError("Malformed multipart request.");
    const content = buffer.subarray(bodyStart, nextDelimiter);

    if (fileName !== undefined) {
      if (name !== "attachment") throw requestError("The only supported file field is attachment.");
      if (Object.hasOwn(fields, name)) throw requestError(`Duplicate multipart field: ${name}.`);
      if (attachment) throw requestError("Only one notice attachment may be uploaded.");
      if (!fileName) throw requestError("Choose a notice attachment file.");
      attachment = {
        fileName,
        contentType: (headers["content-type"] || "").split(";", 1)[0].trim().toLowerCase(),
        data: content,
      };
    } else {
      if (Object.hasOwn(fields, name)) throw requestError(`Duplicate multipart field: ${name}.`);
      fields[name] = content.toString("utf8");
    }

    cursor = nextDelimiter + delimiter.length;
  }
  if (attachment) fields.attachment = attachment;
  return fields;
}

export async function readNoticeRequest(req, maxBytes) {
  const contentType = req.headers["content-type"] || "";
  if (!/^multipart\/form-data\s*;/i.test(contentType)) return null;
  const multipartType = contentType.match(/^multipart\/form-data\s*;\s*boundary=(?:"([^"]+)"|([^;]+))\s*$/i);
  if (!multipartType) throw requestError("Multipart requests must include a valid boundary.");
  const boundary = (multipartType[1] || multipartType[2]).trim();
  if (!/^[0-9A-Za-z'()+_,./:=?-]{1,70}$/.test(boundary)) {
    throw requestError("Invalid multipart boundary.");
  }
  const chunks = [];
  let length = 0;
  for await (const chunk of req) {
    length += chunk.length;
    if (length > maxBytes) {
      throw requestError(`Request body must be smaller than ${Math.floor(maxBytes / 1024 / 1024)} MB`, 413);
    }
    chunks.push(chunk);
  }
  return parseNoticeMultipart(Buffer.concat(chunks), boundary);
}
