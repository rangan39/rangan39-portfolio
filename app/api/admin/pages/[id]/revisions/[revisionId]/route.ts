import { env } from "cloudflare:workers";
import { adminOrResponse } from "../../../../../../../lib/auth/admin";
import { json, problem } from "../../../../../../../lib/auth/responses";
import { getPageRevision } from "../../../../../../../lib/content/site-admin-repository";

/** One saved revision of a page, body included. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string; revisionId: string }> },
) {
  const admin = await adminOrResponse(request);
  if (admin instanceof Response) return admin;

  const { id, revisionId } = await params;
  const numericId = /^\d{1,15}$/.test(revisionId) ? Number(revisionId) : null;
  const revision = numericId === null ? null : await getPageRevision(env.DB, id, numericId);
  return revision ? json({ revision }) : problem(404, `"${id}" has no revision ${revisionId}.`);
}
