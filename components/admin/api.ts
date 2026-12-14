// One way for admin editors to call the admin API and read its errors.

export type ApiResult<Data> =
  | { ok: true; data: Data }
  | { ok: false; status: number; message: string; errors?: Record<string, string> };

export async function apiRequest<Data = unknown>(
  method: "GET" | "POST" | "PUT" | "DELETE",
  url: string,
  body?: unknown,
): Promise<ApiResult<Data>> {
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    return {
      ok: false,
      status: 0,
      message: `Couldn't reach the server: ${(error as Error).message}. Nothing was lost; try again.`,
    };
  }

  if (response.status === 204) return { ok: true, data: undefined as Data };

  let parsed: unknown;
  try {
    parsed = await response.json();
  } catch {
    // Not JSON, e.g. a Cloudflare Access page after the session expired.
    return {
      ok: false,
      status: response.status,
      message:
        response.status === 401 || response.status === 403
          ? "Your admin session has ended. Reload the page to sign in again."
          : `Unexpected response (${response.status} ${response.statusText}).`,
    };
  }

  if (response.ok) return { ok: true, data: parsed as Data };
  const { error, errors } = parsed as { error?: string; errors?: Record<string, string> };
  return {
    ok: false,
    status: response.status,
    message: errors ? "Fix the highlighted fields, then save again." : error ?? `Request failed (${response.status}).`,
    errors,
  };
}
