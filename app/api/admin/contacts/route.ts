import { env } from "cloudflare:workers";
import { adminOrResponse, adminWriteOrResponse } from "../../../../lib/auth/admin";
import { invalid, json } from "../../../../lib/auth/responses";
import { listContactsForAdmin, updateContacts } from "../../../../lib/content/site-admin-repository";
import { validateContacts } from "../../../../lib/content/site-validation";

export async function GET(request: Request) {
  const admin = await adminOrResponse(request);
  if (admin instanceof Response) return admin;
  return json({ contacts: await listContactsForAdmin(env.DB) });
}

/** Saves both contacts from { contacts: [{ type, label, address }, ...] }. */
export async function PUT(request: Request) {
  const write = await adminWriteOrResponse(request);
  if (write instanceof Response) return write;

  const checked = validateContacts(write.body);
  if (!checked.ok) return invalid(checked.errors);

  await updateContacts(env.DB, checked.value);
  console.info(`Admin ${write.admin.email} saved contacts.`);
  return json({ contacts: await listContactsForAdmin(env.DB) });
}
