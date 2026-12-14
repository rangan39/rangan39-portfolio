/**
 * Rules for images uploaded through the admin. Pure functions with no
 * imports, so they run the same in the Worker and in Node unit tests.
 *
 * The file's type is decided by its first bytes, never by the name or the
 * Content-Type the browser sends. SVG is refused: it can carry scripts.
 */

export const maxImageBytes = 5 * 1024 * 1024;

export type ImageType = {
  extension: "png" | "jpg" | "webp" | "gif";
  contentType: "image/png" | "image/jpeg" | "image/webp" | "image/gif";
};

const types: Record<ImageType["extension"], ImageType> = {
  png: { extension: "png", contentType: "image/png" },
  jpg: { extension: "jpg", contentType: "image/jpeg" },
  webp: { extension: "webp", contentType: "image/webp" },
  gif: { extension: "gif", contentType: "image/gif" },
};

function startsWith(bytes: Uint8Array, signature: number[], offset = 0) {
  return signature.every((byte, index) => bytes[offset + index] === byte);
}

const ascii = (text: string) => [...text].map((character) => character.charCodeAt(0));

/** The image type from the file's magic bytes, or null if it isn't one we accept. */
export function sniffImageType(bytes: Uint8Array): ImageType | null {
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return types.png;
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return types.jpg;
  if (startsWith(bytes, ascii("GIF87a")) || startsWith(bytes, ascii("GIF89a"))) return types.gif;
  if (startsWith(bytes, ascii("RIFF")) && startsWith(bytes, ascii("WEBP"), 8)) return types.webp;
  return null;
}

/** A URL-safe stem from the uploaded file name, e.g. "My Photo (1).PNG" → "my-photo-1". */
export function safeStem(fileName: string) {
  // Base name only: browsers send just the name, but never trust that.
  const baseName = fileName.split(/[\\/]/).pop() ?? "";
  return baseName
    .replace(/\.[^.]*$/, "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/, "");
}

// yyyy/mm/<12 hex>-<stem>.<ext>; the random part makes URLs unguessable and unique.
const keyPattern = /^\d{4}\/\d{2}\/[a-f0-9]{12}(-[a-z0-9-]{1,40})?\.(png|jpg|webp|gif)$/;

export function isMediaKey(key: string) {
  return keyPattern.test(key) && !key.includes("--");
}

/** Builds the storage key; the random hex comes from the caller (crypto in the Worker). */
export function mediaKey(now: Date, randomHex: string, fileName: string, type: ImageType) {
  const stem = safeStem(fileName);
  const year = String(now.getUTCFullYear());
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  return `${year}/${month}/${randomHex}${stem ? `-${stem}` : ""}.${type.extension}`;
}

export const mediaUrl = (key: string) => `/media/${key}`;

export type UploadCheck =
  | { ok: true; type: ImageType }
  | { ok: false; status: 413 | 415 | 400; error: string };

export function checkUpload(bytes: Uint8Array): UploadCheck {
  if (bytes.byteLength === 0) return { ok: false, status: 400, error: "The file is empty." };
  if (bytes.byteLength > maxImageBytes) {
    return { ok: false, status: 413, error: `Images can be up to ${maxImageBytes / 1024 / 1024} MB.` };
  }
  const type = sniffImageType(bytes);
  if (!type) {
    return { ok: false, status: 415, error: "Upload a PNG, JPEG, WebP or GIF image. SVG and other files aren't accepted." };
  }
  return { ok: true, type };
}
