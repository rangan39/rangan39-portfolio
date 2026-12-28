import { env } from "cloudflare:workers";
import { adminWriteOrResponse } from "../../../../../lib/auth/admin";
import { invalid, json } from "../../../../../lib/auth/responses";
import { createLinkEntry } from "../../../../../lib/content/site-admin-repository";
import { validateEntry } from "../../../../../lib/content/site-validation";

/** Adds a link entry (built-in views can't be created). */
export async function POST(request: Request) {
  const write = await adminWriteOrResponse(request);
  if (write instanceof Response) return write;

  const checked = validateEntry(write.body, { isLink: true });
  if (!checked.ok) return invalid(checked.errors);

  const created = await createLinkEntry(env.DB, checked.value, write.admin.email);
  if (created === "exists") return invalid({ id: `"${checked.value.id}" is already taken. Pick another id.` });
  if (created === "no-folder") return invalid({ folderId: "That folder doesn't exist." });

  console.info(`Admin ${write.admin.email} added link "${created.id}" (${created.status}).`);
  return json({ entry: created }, 201);
}
