import { env } from "cloudflare:workers";
import { adminOrResponse, adminWriteOrResponse } from "../../../../../lib/auth/admin";
import { invalid, json, problem } from "../../../../../lib/auth/responses";
import { getPageForAdmin, updatePage } from "../../../../../lib/content/site-admin-repository";
import { validatePage } from "../../../../../lib/content/site-validation";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context) {
  const admin = await adminOrResponse(request);
  if (admin instanceof Response) return admin;

  const { id } = await params;
  const page = await getPageForAdmin(env.DB, id);
  return page ? json({ page }) : problem(404, `There is no page called "${id}".`);
}

/**
 * Saves a prose page from { title, ledeMarkdown, bodyMarkdown }. Project
 * pages (opened by a listing entry) need a title; about.txt has none.
 */
export async function PUT(request: Request, { params }: Context) {
  const write = await adminWriteOrResponse(request);
  if (write instanceof Response) return write;

  const { id } = await params;
  const current = await getPageForAdmin(env.DB, id);
  if (!current) return problem(404, `There is no page called "${id}".`);

  const checked = validatePage(write.body, { project: current.isProjectPage });
  if (!checked.ok) return invalid(checked.errors);

  if (!(await updatePage(env.DB, id, checked.value, write.admin.email))) {
    return problem(404, `There is no page called "${id}".`);
  }
  console.info(`Admin ${write.admin.email} saved page "${id}".`);
  return json({ page: checked.value });
}
