// Small helpers so every admin API answers in the same shape.

const noStore = { "cache-control": "no-store" };

export function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: noStore });
}

/** 422 with one message per field, for the editor to show next to each input. */
export function invalid(errors: Record<string, string | undefined>) {
  return json({ errors }, 422);
}

export function problem(status: number, error: string) {
  return json({ error }, status);
}
