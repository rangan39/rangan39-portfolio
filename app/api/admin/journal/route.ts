import { env } from "cloudflare:workers";
import { adminOrResponse, adminWriteOrResponse } from "../../../../lib/auth/admin";
import { createPost, listPostsForAdmin } from "../../../../lib/content/admin-repository";
import { validatePost } from "../../../../lib/content/journal-validation";

const noStore = { "cache-control": "no-store" };

/** Every post, drafts included. */
export async function GET(request: Request) {
  const admin = await adminOrResponse(request);
  if (admin instanceof Response) return admin;

  return Response.json({ posts: await listPostsForAdmin(env.DB) }, { headers: noStore });
}

/** Creates a post from { slug, title, date, summary, bodyMarkdown, status }. */
export async function POST(request: Request) {
  const write = await adminWriteOrResponse(request);
  if (write instanceof Response) return write;

  const result = validatePost(write.body);
  if (!result.ok) {
    return Response.json({ errors: result.errors }, { status: 422, headers: noStore });
  }

  const created = await createPost(env.DB, result.post, write.admin.email);
  if (created === "exists") {
    return Response.json(
      { errors: { slug: `A post called "${result.post.slug}" already exists. Pick another slug.` } },
      { status: 409, headers: noStore },
    );
  }

  console.info(`Admin ${write.admin.email} created post "${created.slug}" (${created.status}).`);
  return Response.json({ post: created }, { status: 201, headers: noStore });
}
