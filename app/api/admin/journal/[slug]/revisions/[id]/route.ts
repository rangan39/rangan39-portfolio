import { env } from "cloudflare:workers";
import { adminOrResponse } from "../../../../../../../lib/auth/admin";
import { getRevision } from "../../../../../../../lib/content/admin-repository";

/** One saved revision, body included. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string; id: string }> },
) {
  const admin = await adminOrResponse(request);
  if (admin instanceof Response) return admin;

  const { slug, id } = await params;
  const revisionId = /^\d{1,15}$/.test(id) ? Number(id) : null;
  const revision = revisionId === null ? null : await getRevision(env.DB, slug, revisionId);
  if (!revision) {
    return Response.json(
      { error: `"${slug}" has no revision ${id}.` },
      { status: 404, headers: { "cache-control": "no-store" } },
    );
  }

  return Response.json({ revision }, { headers: { "cache-control": "no-store" } });
}
