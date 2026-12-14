import assert from "node:assert/strict";
import test from "node:test";
import {
  checkUpload,
  isMediaKey,
  maxImageBytes,
  mediaKey,
  safeStem,
  sniffImageType,
} from "../lib/media/validation.ts";

const bytes = (...values: number[]) => new Uint8Array(values);
const text = (value: string) => new TextEncoder().encode(value);

const png = bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13);
const jpeg = bytes(0xff, 0xd8, 0xff, 0xe0, 0, 16);
const gif = text("GIF89a\x01\x00\x01\x00");
const webp = new Uint8Array([...text("RIFF"), 0x24, 0, 0, 0, ...text("WEBPVP8 ")]);

test("recognises PNG, JPEG, GIF and WebP by their bytes", () => {
  assert.equal(sniffImageType(png)?.contentType, "image/png");
  assert.equal(sniffImageType(jpeg)?.contentType, "image/jpeg");
  assert.equal(sniffImageType(gif)?.contentType, "image/gif");
  assert.equal(sniffImageType(webp)?.contentType, "image/webp");
});

test("refuses SVG, HTML and anything else, whatever it's called", () => {
  for (const content of [
    '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
    "<!doctype html><script>alert(1)</script>",
    "%PDF-1.7",
    "RIFF....WAVEfmt ",
    "",
  ]) {
    assert.equal(sniffImageType(text(content)), null, content.slice(0, 20));
  }
});

test("upload checks: empty, too large, wrong type", () => {
  assert.deepEqual(checkUpload(new Uint8Array()), { ok: false, status: 400, error: "The file is empty." });
  const big = new Uint8Array(maxImageBytes + 1);
  big.set(png);
  assert.equal((checkUpload(big) as { status: number }).status, 413);
  assert.equal((checkUpload(text("<svg/>")) as { status: number }).status, 415);
  assert.equal(checkUpload(png).ok, true);
});

test("keys are dated, random, and use a safe stem from the file name", () => {
  const type = sniffImageType(png)!;
  const key = mediaKey(new Date("2026-12-14T12:00:00Z"), "a1b2c3d4e5f6", "My Photo (1).PNG", type);
  assert.equal(key, "2026/12/a1b2c3d4e5f6-my-photo-1.png");
  assert.equal(isMediaKey(key), true);
  assert.equal(mediaKey(new Date("2026-01-05T00:00:00Z"), "a1b2c3d4e5f6", "!!!.png", type), "2026/01/a1b2c3d4e5f6.png");
  assert.equal(safeStem("../../etc/passwd"), "passwd");
  assert.equal(safeStem("C:\\Users\\me\\Photo.png"), "photo");
  assert.equal(safeStem("Café déjà vu.jpeg"), "cafe-deja-vu");
});

test("only well-formed keys are ever looked up", () => {
  for (const key of [
    "2026/12/a1b2c3d4e5f6-photo.png",
    "2026/12/a1b2c3d4e5f6.webp",
  ]) {
    assert.equal(isMediaKey(key), true, key);
  }
  for (const key of [
    "../secrets.png",
    "2026/12/a1b2c3d4e5f6-photo.svg",
    "2026/12/a1b2c3d4e5f6-photo.html",
    "2026/12/A1B2C3D4E5F6-photo.png",
    "2026/12/a1b2-photo.png",
    "2026/12/a1b2c3d4e5f6-Photo.png",
    "2026/12/a1b2c3d4e5f6--x.png",
    "2026/12/a1b2c3d4e5f6-photo.png/../../x",
    "",
  ]) {
    assert.equal(isMediaKey(key), false, key);
  }
});
