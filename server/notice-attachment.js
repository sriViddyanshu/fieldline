import { mkdir, unlink, writeFile } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";
import { randomUUID } from "node:crypto";

const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
const MIME_TYPES = new Map([
  ["application/pdf", { extension: ".pdf", allowedExtensions: [".pdf"], signature: (data) => data.subarray(0, 5).equals(Buffer.from("%PDF-")) }],
  ["image/jpeg", { extension: ".jpg", allowedExtensions: [".jpg", ".jpeg"], signature: (data) => data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff }],
  ["image/png", { extension: ".png", allowedExtensions: [".png"], signature: (data) => data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) }],
]);

export function decodeNoticeAttachment(attachment) {
  if (!attachment || typeof attachment !== "object" || Array.isArray(attachment)) {
    throw Object.assign(new Error("Attachment must include fileName, contentType, and dataBase64."), { status: 400 });
  }
  const { fileName, contentType, dataBase64 } = attachment;
  if (typeof fileName !== "string" || typeof contentType !== "string" || typeof dataBase64 !== "string") {
    throw Object.assign(new Error("Attachment must include fileName, contentType, and dataBase64 as strings."), { status: 400 });
  }
  const normalizedType = contentType.trim().toLowerCase();
  const type = MIME_TYPES.get(normalizedType);
  if (!type) {
    throw Object.assign(new Error("Only PDF, JPEG, and PNG notice attachments are supported."), { status: 400 });
  }
  if (!dataBase64 || dataBase64.length > Math.ceil(MAX_ATTACHMENT_BYTES / 3) * 4
    || dataBase64.length % 4 !== 0 || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(dataBase64)) {
    throw Object.assign(new Error("Attachment data must be valid base64 and no larger than 5 MB."), { status: 400 });
  }
  const data = Buffer.from(dataBase64, "base64");
  if (!data.length || data.length > MAX_ATTACHMENT_BYTES || data.toString("base64") !== dataBase64) {
    throw Object.assign(new Error("Attachment data must be valid base64 and no larger than 5 MB."), { status: 400 });
  }
  return validateNoticeAttachment(fileName, normalizedType, data);
}

function validateNoticeAttachment(fileName, contentType, data) {
  if (typeof fileName !== "string" || !Buffer.isBuffer(data)) {
    throw Object.assign(new Error("Attachment must include a file name and file content."), { status: 400 });
  }
  if (!data.length || data.length > MAX_ATTACHMENT_BYTES) {
    throw Object.assign(new Error("Attachment content must be no larger than 5 MB."), { status: 400 });
  }
  const normalizedType = typeof contentType === "string" ? contentType.trim().toLowerCase() : "";
  const type = MIME_TYPES.get(normalizedType);
  if (!type) {
    throw Object.assign(new Error("Only PDF, JPEG, and PNG notice attachments are supported."), { status: 400 });
  }
  if (!type.signature(data)) {
    throw Object.assign(new Error("The attachment content does not match its declared file type."), { status: 400 });
  }
  const safeName = fileName
    .replace(/[\\/\u0000-\u001f\u007f<>:"|?*]/g, "_")
    .trim()
    .slice(0, 200);
  if (!safeName || !type.allowedExtensions.includes(extname(safeName).toLowerCase())) {
    throw Object.assign(new Error(`The file name extension does not match ${normalizedType}.`), { status: 400 });
  }
  return { fileName: safeName, contentType: normalizedType, data, extension: type.extension };
}

export async function saveNoticeAttachment(attachment, directory) {
  const decoded = Buffer.isBuffer(attachment?.data)
    ? validateNoticeAttachment(attachment.fileName, attachment.contentType, attachment.data)
    : decodeNoticeAttachment(attachment);
  await mkdir(directory, { recursive: true });
  const storageName = `${randomUUID()}${decoded.extension}`;
  const target = resolve(directory, storageName);
  if (!target.startsWith(`${resolve(directory)}${sep}`)) throw new Error("Invalid notice attachment path.");
  await writeFile(target, decoded.data, { flag: "wx", mode: 0o600 });
  return { storageName, fileName: decoded.fileName, contentType: decoded.contentType };
}

export function resolveNoticeAttachment(storageName, directory) {
  if (typeof storageName !== "string" || !/^[0-9a-f-]{36}\.(pdf|jpg|png)$/.test(storageName)) {
    throw Object.assign(new Error("Notice attachment not found."), { status: 404 });
  }
  const target = resolve(directory, storageName);
  if (!target.startsWith(`${resolve(directory)}${sep}`)) {
    throw Object.assign(new Error("Notice attachment not found."), { status: 404 });
  }
  return target;
}

export async function removeNoticeAttachment(storageName, directory) {
  if (!storageName) return;
  await unlink(resolveNoticeAttachment(storageName, directory)).catch((error) => {
    if (error?.code !== "ENOENT") throw error;
  });
}
