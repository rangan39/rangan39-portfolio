import { env } from "cloudflare:workers";
import { adminOrResponse } from "../../../../lib/auth/admin";
import { json } from "../../../../lib/auth/responses";
import { getListingForAdmin } from "../../../../lib/content/site-admin-repository";

/** Every folder and entry, drafts included, in display order. */
export async function GET(request: Request) {
  const admin = await adminOrResponse(request);
  if (admin instanceof Response) return admin;
  return json(await getListingForAdmin(env.DB));
}
