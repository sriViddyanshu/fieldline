import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
  decodeNoticeAttachment,
  removeNoticeAttachment,
  resolveNoticeAttachment,
  saveNoticeAttachment,
} from "./notice-attachment.js";

const PDF_BYTES = Buffer.from("%PDF-1.7\nsynthetic test document\n");
const encode = (data) => data.toString("base64");
const pdfAttachment = {
  fileName: "notice.pdf",
  contentType: "application/pdf",
  dataBase64: encode(PDF_BYTES),
};

test("validates and saves a PDF with a generated storage name", async () => {
  const directory = await mkdtemp(join(tmpdir(), "fieldline-notice-"));
  try {
    const saved = await saveNoticeAttachment(pdfAttachment, directory);
    assert.match(saved.storageName, /^[0-9a-f-]{36}\.pdf$/);
    assert.equal(saved.fileName, pdfAttachment.fileName);
    assert.deepEqual(await readFile(resolveNoticeAttachment(saved.storageName, directory)), PDF_BYTES);
    await removeNoticeAttachment(saved.storageName, directory);
    await assert.rejects(readFile(resolveNoticeAttachment(saved.storageName, directory)), { code: "ENOENT" });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("rejects mismatched and unsupported attachment types", () => {
  assert.throws(() => decodeNoticeAttachment({ ...pdfAttachment, contentType: "image/png" }), { status: 400 });
  assert.throws(() => decodeNoticeAttachment({ ...pdfAttachment, fileName: "notice.exe" }), { status: 400 });
  assert.throws(() => decodeNoticeAttachment({ ...pdfAttachment, contentType: "text/html" }), { status: 400 });
});

test("rejects unsafe stored file names", () => {
  assert.throws(() => resolveNoticeAttachment("..\\secret.pdf", "C:\\notice-files"), { status: 404 });
});
