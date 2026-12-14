import { env } from "cloudflare:workers";
import { adminOrResponse, adminWriteOrResponse } from "../../../../../lib/auth/admin";
import {
  deleteDraftPost,
  getPostForAdmin,
  updatePost,
} from "../../../../../lib/content/admin-repository";
import { validatePost } from "../../../../../lib/content/journal-validation";

type Context = { params: Promise<{ slug: string }> };

const noStore = { "cache-control": "no-store" };

function notFound(slug: string) {
  return Response.json(
    { error: `There is no post called "${slug}".` },
    { status: 404, headers: noStore },
  );
}

/** One post, drafts included. */
export async function GET(request: Request, { params }: Context) {
  const admin = await adminOrResponse(request);
  if (admin instanceof Response) return admin;

  const { slug } = await params;
  const post = await getPostForAdmin(env.DB, slug);
  return post ? Response.json({ post }, { headers: noStore }) : notFound(slug);
}

/** Saves a post. The slug comes from the URL and can't be changed. */
export async function PUT(request: Request, { params }: Context) {
  const write = await adminWriteOrResponse(request);
  if (write instanceof Response) return write;

  const { slug } = await params;
  const body = write.body && typeof write.body === "object" ? write.body : {};
  const result = validatePost({ ...body, slug });
  if (!result.ok) {
    return Response.json({ errors: result.errors }, { status: 422, headers: noStore });
  }

  const updated = await updatePost(env.DB, slug, result.post, write.admin.email);
  if (!updated) return notFound(slug);

  console.info(`Admin ${write.admin.email} saved post "${slug}" (${updated.status}).`);
  return Response.json({ post: updated }, { headers: noStore });
}

/** Deletes a draft and its history. Published posts have to be unpublished first. */
export async function DELETE(request: Request, { params }: Context) {
  const write = await adminWriteOrResponse(request);
  if (write instanceof Response) return write;

  const { slug } = await params;
  const outcome = await deleteDraftPost(env.DB, slug);
  if (outcome === "not-found") return notFound(slug);
  if (outcome === "published") {
    return Response.json(
      { error: `"${slug}" is published. Unpublish it before deleting it.` },
      { status: 409, headers: noStore },
    );
  }

  console.info(`Admin ${write.admin.email} deleted draft "${slug}".`);
  return new Response(null, { status: 204 });
}
