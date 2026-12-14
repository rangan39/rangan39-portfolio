import { env } from "cloudflare:workers";
import { isMediaKey } from "../../../lib/media/validation";

const imageTypes = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);

function notFound() {
  return new Response("Not found.", {
    status: 404,
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  });
}

// Public: serves an uploaded image. Keys are random, never listed publicly,
// and only well-formed keys are looked up at all.
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ key: string[] }> },
) {
  const key = (await params).key.join("/");
  if (!isMediaKey(key)) return notFound();

  const object = await env.MEDIA.get(key);
  const contentType = object?.httpMetadata?.contentType;
  if (!object || !contentType || !imageTypes.has(contentType)) return notFound();

  return new Response(object.body, {
    headers: {
      "content-type": contentType,
      "content-length": String(object.size),
      etag: object.httpEtag,
      // A key never changes content: a new upload gets a new key.
      "cache-control": "public, max-age=31536000, immutable",
      // Belt and braces: never sniff it as anything else, never run anything in it.
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
    },
  });
}
