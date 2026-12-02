import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { parseNoticeMultipart } from "./notice-request.js";
import { removeNoticeAttachment, resolveNoticeAttachment, saveNoticeAttachment } from "./notice-attachment.js";

const boundary = "fieldline-test-boundary";
const pdf = Buffer.from("%PDF-1.7\nsynthetic notice\n");

function multipartPart(name, value, { fileName, contentType } = {}) {
  const headers = [
    `Content-Disposition: form-data; name="${name}"${fileName ? `; filename="${fileName}"` : ""}`,
    ...(contentType ? [`Content-Type: ${contentType}`] : []),
  ];
  const content = Buffer.isBuffer(value) ? value : Buffer.from(value);
  return Buffer.concat([
    Buffer.from(`--${boundary}\r\n${headers.join("\r\n")}\r\n\r\n`),
    content,
    Buffer.from("\r\n"),
  ]);
}

function multipartBody(...parts) {
  return Buffer.concat([...parts, Buffer.from(`--${boundary}--\r\n`)]);
}

test("parses notice fields and saves file bytes from multipart form data", async () => {
  const request = parseNoticeMultipart(multipartBody(
    multipartPart("Notice_Number", "N-12345"),
    multipartPart("Violation_Type", "Unpaid toll"),
    multipartPart("attachment", pdf, { fileName: "notice.pdf", contentType: "application/pdf" }),
  ), boundary);

  assert.equal(request.Notice_Number, "N-12345");
  assert.equal(request.Violation_Type, "Unpaid toll");
  assert.equal(request.attachment.fileName, "notice.pdf");
  assert.equal(request.attachment.contentType, "application/pdf");
  assert.deepEqual(request.attachment.data, pdf);
  const directory = await mkdtemp(join(tmpdir(), "fieldline-multipart-notice-"));
  try {
    const saved = await saveNoticeAttachment(request.attachment, directory);
    assert.deepEqual(await readFile(resolveNoticeAttachment(saved.storageName, directory)), pdf);
    await removeNoticeAttachment(saved.storageName, directory);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("rejects malformed multipart bodies and unsupported file fields", () => {
  assert.throws(() => parseNoticeMultipart(Buffer.from("invalid"), boundary), { status: 400 });
  assert.throws(() => parseNoticeMultipart(multipartBody(
    multipartPart("otherFile", pdf, { fileName: "notice.pdf", contentType: "application/pdf" }),
  ), boundary), { status: 400 });
});
