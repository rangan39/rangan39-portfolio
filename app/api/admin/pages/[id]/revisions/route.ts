import { env } from "cloudflare:workers";
import { adminOrResponse } from "../../../../../../lib/auth/admin";
import { json, problem } from "../../../../../../lib/auth/responses";
import { getPageForAdmin, listPageRevisions } from "../../../../../../lib/content/site-admin-repository";

/** A page's history, newest first (without bodies; fetch one revision for that). */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await adminOrResponse(request);
  if (admin instanceof Response) return admin;

  const { id } = await params;
  if (!(await getPageForAdmin(env.DB, id))) return problem(404, `There is no page called "${id}".`);
  return json({ revisions: await listPageRevisions(env.DB, id) });
}
