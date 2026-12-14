import { env } from "cloudflare:workers";
import { adminWriteOrResponse } from "../../../../../lib/auth/admin";
import { invalid, json } from "../../../../../lib/auth/responses";
import { createFolder } from "../../../../../lib/content/site-admin-repository";
import { validateFolder } from "../../../../../lib/content/site-validation";

/** Adds a folder at the end of the listing. */
export async function POST(request: Request) {
  const write = await adminWriteOrResponse(request);
  if (write instanceof Response) return write;

  const checked = validateFolder(write.body);
  if (!checked.ok) return invalid(checked.errors);

  if ((await createFolder(env.DB, checked.value, write.admin.email)) === "exists") {
    return invalid({ id: `"${checked.value.id}" is already taken. Pick another id.` });
  }
  console.info(`Admin ${write.admin.email} added folder "${checked.value.id}" (${checked.value.status}).`);
  return json({ folder: checked.value }, 201);
}
