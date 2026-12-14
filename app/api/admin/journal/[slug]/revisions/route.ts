import { env } from "cloudflare:workers";
import { adminOrResponse } from "../../../../../../lib/auth/admin";
import { getPostForAdmin, listRevisions } from "../../../../../../lib/content/admin-repository";

/** A post's history, newest first (without bodies; fetch one revision for that). */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const admin = await adminOrResponse(request);
  if (admin instanceof Response) return admin;

  const { slug } = await params;
  if (!(await getPostForAdmin(env.DB, slug))) {
    return Response.json({ error: `There is no post called "${slug}".` }, { status: 404 });
  }

  return Response.json(
    { revisions: await listRevisions(env.DB, slug) },
    { headers: { "cache-control": "no-store" } },
  );
}
