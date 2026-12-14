import { env } from "cloudflare:workers";
import { getPublishedPostBody } from "../../../../lib/content/repository";

// Serves a published post's Markdown to the journal view. Drafts and unknown
// slugs get the same 404, so the response never reveals that a draft exists.
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const body = await getPublishedPostBody(env.DB, slug);

  if (body === null) {
    return new Response("Journal entry not found.", {
      status: 404,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }

  return new Response(body, {
    headers: {
      "content-type": "text/markdown; charset=utf-8",
      // Revalidate every time so edits and unpublishing take effect at once.
      "cache-control": "no-cache",
    },
  });
}
