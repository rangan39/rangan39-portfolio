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

const maxJsonBodyBytes = 1_000_000;

/**
 * For admin route handlers that change data: the admin plus the parsed JSON
 * body, or the error response to return as-is. Besides the Access check it
 * requires a same-origin `Origin` header, so another site can't make a
 * signed-in browser submit changes (CSRF), and it caps the body size.
 */
export async function adminWriteOrResponse(
  request: Request,
): Promise<{ admin: AdminIdentity; body: unknown } | Response> {
  const admin = await adminOrResponse(request);
  if (admin instanceof Response) return admin;

  const origin = request.headers.get("origin");
  if (origin !== new URL(request.url).origin) {
    console.warn(`Admin write refused: Origin ${origin ?? "(none)"} does not match ${request.url}`);
    return Response.json(
      { error: "Changes must come from the admin pages on this site." },
      { status: 403 },
    );
  }

  if (request.method === "DELETE") return { admin, body: null };

  const declaredLength = Number(request.headers.get("content-length") ?? "0");
  if (declaredLength > maxJsonBodyBytes) {
    return Response.json({ error: "Request body is too large." }, { status: 413 });
  }
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return Response.json({ error: "Send the post as application/json." }, { status: 415 });
  }

  const raw = await request.text();
  if (raw.length > maxJsonBodyBytes) {
    return Response.json({ error: "Request body is too large." }, { status: 413 });
  }
  try {
    return { admin, body: JSON.parse(raw) };
  } catch (error) {
    return Response.json(
      { error: `Request body is not valid JSON: ${(error as Error).message}` },
      { status: 400 },
    );
  }
}

/**
 * For admin uploads: the admin, or the error response to return as-is. Same
 * Access and same-origin checks as JSON writes; the body is read by the
 * caller, which must still check its real size.
 */
export async function adminUploadOrResponse(
  request: Request,
  maxBytes: number,
): Promise<AdminIdentity | Response> {
  const admin = await adminOrResponse(request);
  if (admin instanceof Response) return admin;

  const origin = request.headers.get("origin");
  if (origin !== new URL(request.url).origin) {
    console.warn(`Admin upload refused: Origin ${origin ?? "(none)"} does not match ${request.url}`);
    return Response.json({ error: "Uploads must come from the admin pages on this site." }, { status: 403 });
  }
  const declaredLength = Number(request.headers.get("content-length") ?? "0");
  if (declaredLength > maxBytes) {
    return Response.json({ error: `Images can be up to ${maxBytes / 1024 / 1024} MB.` }, { status: 413 });
  }
  return admin;
}

