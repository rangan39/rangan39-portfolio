import type { PostInput, PostStatus } from "./journal-validation";

// Admin-only queries. Unlike repository.ts these see drafts, so nothing here
// may be called from a public page or route.

export type AdminPostSummary = {
  slug: string;
  title: string;
  date: string;
  status: PostStatus;
  updatedAt: string;
};

export type AdminPost = PostInput & { updatedAt: string };

type PostRow = {
  slug: string;
  title: string;
  date: string;
  summary: string;
  body_markdown: string;
  status: PostStatus;
  updated_at: string;
};

const now = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')";

function toPost(row: PostRow): AdminPost {
  return {
    slug: row.slug,
    title: row.title,
    date: row.date,
    summary: row.summary,
    bodyMarkdown: row.body_markdown,
    status: row.status,
    updatedAt: row.updated_at,
  };
}

export async function listPostsForAdmin(db: D1Database): Promise<AdminPostSummary[]> {
  const { results } = await db
    .prepare(
      "SELECT slug, title, date, status, updated_at AS updatedAt FROM journal_posts ORDER BY date DESC, slug",
    )
    .all<AdminPostSummary>();
  return results;
}

export async function getPostForAdmin(db: D1Database, slug: string): Promise<AdminPost | null> {
  const row = await db
    .prepare(
      "SELECT slug, title, date, summary, body_markdown, status, updated_at FROM journal_posts WHERE slug = ?",
    )
    .bind(slug)
    .first<PostRow>();
  return row ? toPost(row) : null;
}

/** Returns the new post, or "exists" if the slug is taken. */
export async function createPost(db: D1Database, post: PostInput): Promise<AdminPost | "exists"> {
  const result = await db
    .prepare(
      `INSERT INTO journal_posts (slug, title, date, summary, body_markdown, status)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (slug) DO NOTHING`,
    )
    .bind(post.slug, post.title, post.date, post.summary, post.bodyMarkdown, post.status)
    .run();
  if (result.meta.changes === 0) return "exists";

  const created = await getPostForAdmin(db, post.slug);
  if (!created) throw new Error(`Post "${post.slug}" was inserted but could not be read back.`);
  return created;
}

/** Updates everything but the slug. Returns null if there is no such post. */
export async function updatePost(db: D1Database, slug: string, post: PostInput): Promise<AdminPost | null> {
  const result = await db
    .prepare(
      `UPDATE journal_posts
       SET title = ?, date = ?, summary = ?, body_markdown = ?, status = ?, updated_at = ${now}
       WHERE slug = ?`,
    )
    .bind(post.title, post.date, post.summary, post.bodyMarkdown, post.status, slug)
    .run();
  if (result.meta.changes === 0) return null;
  return getPostForAdmin(db, slug);
}

/** Deletes a draft. Published posts must be unpublished first. */
export async function deleteDraftPost(
  db: D1Database,
  slug: string,
): Promise<"deleted" | "not-found" | "published"> {
  const result = await db
    .prepare("DELETE FROM journal_posts WHERE slug = ? AND status = 'draft'")
    .bind(slug)
    .run();
  if (result.meta.changes > 0) return "deleted";
  return (await getPostForAdmin(db, slug)) ? "published" : "not-found";
}
