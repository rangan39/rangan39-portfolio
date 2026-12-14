import { env } from "cloudflare:workers";
import { adminWriteOrResponse } from "../../../../../lib/auth/admin";
import { invalid, json } from "../../../../../lib/auth/responses";
import { createPageEntry } from "../../../../../lib/content/site-admin-repository";
import { siteLimits, validateEntry } from "../../../../../lib/content/site-validation";

/**
 * Adds a project page: a listing entry plus an empty page to write in, from
 * the entry fields and { title }. New pages usually start as drafts.
 */
export async function POST(request: Request) {
  const write = await adminWriteOrResponse(request);
  if (write instanceof Response) return write;

  const body = (write.body && typeof write.body === "object" ? write.body : {}) as Record<string, unknown>;
  const checked = validateEntry(body, { isLink: false });
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const titleError = !title
    ? "Add a title."
    : title.length > siteLimits.title
      ? `Keep the title to ${siteLimits.title} characters or fewer.`
      : null;
  if (!checked.ok || titleError) {
    return invalid({ ...(checked.ok ? {} : checked.errors), ...(titleError ? { title: titleError } : {}) });
  }

  const created = await createPageEntry(env.DB, checked.value, title, write.admin.email);
  if (created === "exists") return invalid({ id: `"${checked.value.id}" is already taken. Pick another id.` });
  if (created === "no-folder") return invalid({ folderId: "That folder doesn't exist." });

  console.info(`Admin ${write.admin.email} added page "${created.id}" (${created.status}).`);
  return json({ entry: created }, 201);
}
