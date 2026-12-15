import { env } from "cloudflare:workers";
import { adminOrResponse } from "../../../../../lib/auth/admin";
import { json } from "../../../../../lib/auth/responses";
import { listListingChanges } from "../../../../../lib/content/site-admin-repository";

/** Recent listing changes, newest first. `?limit=` up to 1000 (default 200). */
export async function GET(request: Request) {
  const admin = await adminOrResponse(request);
  if (admin instanceof Response) return admin;

  const limit = Number(new URL(request.url).searchParams.get("limit") ?? "200");
  return json({ changes: await listListingChanges(env.DB, Number.isFinite(limit) ? limit : 200) });
}
