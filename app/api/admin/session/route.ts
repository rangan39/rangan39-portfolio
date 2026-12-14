import { adminOrResponse } from "../../../../lib/auth/admin";

// Who the admin API thinks you are. The admin editor (phase 4) calls this to
// show the signed-in account; tests use it to exercise the API guard.
export async function GET(request: Request) {
  const admin = await adminOrResponse(request);
  if (admin instanceof Response) return admin;

  return Response.json(
    { email: admin.email },
    { headers: { "cache-control": "no-store" } },
  );
}
