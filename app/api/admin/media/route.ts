import { env } from "cloudflare:workers";
import { adminOrResponse, adminUploadOrResponse } from "../../../../lib/auth/admin";
import { json, problem } from "../../../../lib/auth/responses";
import { listMedia } from "../../../../lib/media/library";
import { checkUpload, maxImageBytes, mediaKey, mediaUrl } from "../../../../lib/media/validation";

/** Every uploaded image, newest first. */
export async function GET(request: Request) {
  const admin = await adminOrResponse(request);
  if (admin instanceof Response) return admin;
  return json({ items: await listMedia(env.MEDIA) });
}

/**
 * Stores one image sent as the raw request body. The file name comes from
 * the X-File-Name header and only shapes the key; the type comes from the
 * file's own bytes.
 */
export async function POST(request: Request) {
  const admin = await adminUploadOrResponse(request, maxImageBytes);
  if (admin instanceof Response) return admin;

  const bytes = new Uint8Array(await request.arrayBuffer());
  const checked = checkUpload(bytes);
  if (!checked.ok) return problem(checked.status, checked.error);

  const rawName = request.headers.get("x-file-name") ?? "";
  let fileName = rawName;
  try {
    fileName = decodeURIComponent(rawName);
  } catch {
    // Not percent-encoded; use it as sent (it only shapes the key).
  }
  const random = [...crypto.getRandomValues(new Uint8Array(6))]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  const key = mediaKey(new Date(), random, fileName, checked.type);

  await env.MEDIA.put(key, bytes, {
    httpMetadata: { contentType: checked.type.contentType },
    customMetadata: { originalName: fileName.slice(0, 200), uploadedBy: admin.email },
  });

  console.info(`Admin ${admin.email} uploaded ${key} (${bytes.byteLength} bytes).`);
  return json({ key, url: mediaUrl(key), contentType: checked.type.contentType, size: bytes.byteLength }, 201);
}
