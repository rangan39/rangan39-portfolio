import { env } from "cloudflare:workers";
import { adminWriteOrResponse } from "../../../../../lib/auth/admin";
import { json, problem } from "../../../../../lib/auth/responses";
import { findMediaReferences } from "../../../../../lib/media/references";
import { isMediaKey, mediaUrl } from "../../../../../lib/media/validation";

/** Deletes an image, unless a post or page still uses it. */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ key: string[] }> },
) {
  const write = await adminWriteOrResponse(request);
  if (write instanceof Response) return write;

  const key = (await params).key.join("/");
  if (!isMediaKey(key) || !(await env.MEDIA.head(key))) {
    return problem(404, "There is no such image.");
  }

  const references = await findMediaReferences(env.DB, mediaUrl(key));
  if (references.length > 0) {
    return json(
      {
        error: `Still used by ${references.map((ref) => `the ${ref.kind} "${ref.title}"`).join(", ")}. Remove it there first.`,
        references,
      },
      409,
    );
  }

  await env.MEDIA.delete(key);
  console.info(`Admin ${write.admin.email} deleted ${key}.`);
  return new Response(null, { status: 204 });
}
