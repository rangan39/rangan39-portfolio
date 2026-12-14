import { env } from "cloudflare:workers";
import { adminWriteOrResponse } from "../../../../../../lib/auth/admin";
import { invalid, json, problem } from "../../../../../../lib/auth/responses";
import { deleteFolder, updateFolder } from "../../../../../../lib/content/site-admin-repository";
import { validateFolder } from "../../../../../../lib/content/site-validation";

type Context = { params: Promise<{ id: string }> };

/** Saves a folder. The id comes from the URL and can't be changed. */
export async function PUT(request: Request, { params }: Context) {
  const write = await adminWriteOrResponse(request);
  if (write instanceof Response) return write;

  const { id } = await params;
  const body = write.body && typeof write.body === "object" ? write.body : {};
  const checked = validateFolder({ ...body, id });
  if (!checked.ok) return invalid(checked.errors);

  if (!(await updateFolder(env.DB, id, checked.value, write.admin.email))) {
    return problem(404, `There is no folder called "${id}".`);
  }
  console.info(`Admin ${write.admin.email} saved folder "${id}" (${checked.value.status}).`);
  return json({ folder: checked.value });
}

/** Deletes an empty draft folder. */
export async function DELETE(request: Request, { params }: Context) {
  const write = await adminWriteOrResponse(request);
  if (write instanceof Response) return write;

  const { id } = await params;
  const outcome = await deleteFolder(env.DB, id, write.admin.email);
  if (outcome === "not-found") return problem(404, `There is no folder called "${id}".`);
  if (outcome === "published") return problem(409, `"${id}" is published. Unpublish it before deleting it.`);
  if (outcome === "not-empty") return problem(409, `"${id}" still has entries. Move or delete them first.`);

  console.info(`Admin ${write.admin.email} deleted folder "${id}".`);
  return new Response(null, { status: 204 });
}
