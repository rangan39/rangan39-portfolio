import { env } from "cloudflare:workers";
import { getPublishedProjectPage } from "../../../../lib/content/repository";

// A project page for the explorer to show. Draft, unlisted and unknown pages
// all get the same 404, so the response never reveals that a draft exists.
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const page = await getPublishedProjectPage(env.DB, id);

  if (!page) {
    return new Response("Page not found.", {
      status: 404,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }

  return Response.json(page, {
    headers: {
      // Revalidate every time so edits and unpublishing take effect at once.
      "cache-control": "no-cache",
    },
  });
}
