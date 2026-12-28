import { env } from "cloudflare:workers";
import { adminWriteOrResponse } from "../../../../../lib/auth/admin";
import { invalid, json, problem } from "../../../../../lib/auth/responses";
import { reorder } from "../../../../../lib/content/site-admin-repository";
import { validateOrder } from "../../../../../lib/content/site-validation";

/** Sets display order from { scope: "folders" | "root" | <folder id>, ids: [...] }. */
export async function PUT(request: Request) {
  const write = await adminWriteOrResponse(request);
  if (write instanceof Response) return write;

  const checked = validateOrder(write.body);
  if (!checked.ok) return invalid(checked.errors);

  const outcome = await reorder(env.DB, checked.value.scope, checked.value.ids, write.admin.email);
  if (outcome === "mismatch") {
    return problem(409, "The listing changed since you loaded it. Reload and try again.");
  }
  return json({ ok: true });
}
