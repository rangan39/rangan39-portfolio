import { env } from "cloudflare:workers";
import { NextResponse, type NextRequest } from "next/server";
import { checkAdminRequest } from "./lib/auth/access";

// First line of defence for the admin: refuse anything without a valid
// Cloudflare Access token before it reaches a page or handler. Those check
// again themselves (see lib/auth/admin.ts).
export async function proxy(request: NextRequest) {
  const result = await checkAdminRequest(request.headers, env);
  if (result.ok) return NextResponse.next();

  console.warn(`Admin access refused (${result.status}): ${result.reason}`);
  return new NextResponse(
    result.status === 503
      ? "Admin sign-in isn't configured yet."
      : "You need to sign in through Cloudflare Access to use the admin.",
    {
      status: result.status,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
    },
  );
}

export const config = {
  matcher: ["/admin", "/admin/:path*", "/api/admin/:path*"],
};
