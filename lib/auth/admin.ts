import { env } from "cloudflare:workers";
import { headers } from "next/headers";
import { forbidden } from "next/navigation";
import { checkAdminRequest, type AdminIdentity } from "./access";

// Every admin page, route handler and server action calls one of these, even
// though proxy.ts already checks: middleware-only auth has been bypassed in
// Next.js before (GHSA-6gpp-xcg3-4w24), so the check also lives next to the data.

/** For server components and server actions: the admin, or a 403 page. */
export async function requireAdmin(): Promise<AdminIdentity> {
  const result = await checkAdminRequest(await headers(), env);
  if (!result.ok) {
    console.warn(`Admin access refused (${result.status}): ${result.reason}`);
    forbidden();
  }
  return result.identity;
}

/** For route handlers: the admin, or the error response to return as-is. */
export async function adminOrResponse(
  request: Request,
): Promise<AdminIdentity | Response> {
  const result = await checkAdminRequest(request.headers, env);
  if (result.ok) return result.identity;
  console.warn(`Admin access refused (${result.status}): ${result.reason}`);
  return Response.json({ error: result.reason }, { status: result.status });
}
