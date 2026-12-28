import { env } from "cloudflare:workers";
import { adminOrResponse, adminWriteOrResponse } from "../../../../../../lib/auth/admin";
import { invalid, json, problem } from "../../../../../../lib/auth/responses";
import {
  deleteEntry,
  getEntryForAdmin,
  updateEntry,
} from "../../../../../../lib/content/site-admin-repository";
import { validateEntry } from "../../../../../../lib/content/site-validation";

type Context = { params: Promise<{ id: string }> };

const missing = (id: string) => problem(404, `There is no entry called "${id}".`);

export async function GET(request: Request, { params }: Context) {
  const admin = await adminOrResponse(request);
  if (admin instanceof Response) return admin;

  const { id } = await params;
  const entry = await getEntryForAdmin(env.DB, id);
  return entry ? json({ entry }) : missing(id);
}

/** Saves an entry. The id comes from the URL and can't be changed. */
export async function PUT(request: Request, { params }: Context) {
  const write = await adminWriteOrResponse(request);
  if (write instanceof Response) return write;

  const { id } = await params;
  const current = await getEntryForAdmin(env.DB, id);
  if (!current) return missing(id);

  const body = write.body && typeof write.body === "object" ? write.body : {};
  const checked = validateEntry({ ...body, id }, { isLink: current.kind === "link" });
  if (!checked.ok) return invalid(checked.errors);

  const saved = await updateEntry(env.DB, id, checked.value, write.admin.email);
  if (saved === "not-found") return missing(id);
  if (saved === "no-folder") return invalid({ folderId: "That folder doesn't exist." });

  console.info(`Admin ${write.admin.email} saved entry "${id}" (${saved.status}).`);
  return json({ entry: saved });
}

/** Deletes a draft link entry. */
export async function DELETE(request: Request, { params }: Context) {
  const write = await adminWriteOrResponse(request);
  if (write instanceof Response) return write;

  const { id } = await params;
  const outcome = await deleteEntry(env.DB, id, write.admin.email);
  if (outcome === "not-found") return missing(id);
  if (outcome === "built-in") return problem(409, `"${id}" is built into the site. Unpublish it to hide it instead.`);
  if (outcome === "published") return problem(409, `"${id}" is published. Unpublish it before deleting it.`);

  console.info(`Admin ${write.admin.email} deleted entry "${id}".`);
  return new Response(null, { status: 204 });
}
