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
export type RevisionReason = "seeded" | "created" | "saved" | "published" | "unpublished";

/**
 * Copies the post as it now stands into its history. Batched with the write
 * it records, so a post never changes without a revision (D1 runs a batch
 * as one transaction). `onlyIfNoHistory` keeps a failed create from adding
 * a revision to someone else's post.
 */
function recordRevision(
  db: D1Database,
  slug: string,
  reason: RevisionReason,
  savedBy: string,
  { onlyIfNoHistory = false } = {},
) {
  return db
    .prepare(
      `INSERT INTO journal_post_revisions (slug, title, date, summary, body_markdown, status, reason, saved_by)
       SELECT slug, title, date, summary, body_markdown, status, ?, ?
       FROM journal_posts
       WHERE slug = ?${onlyIfNoHistory ? " AND NOT EXISTS (SELECT 1 FROM journal_post_revisions WHERE slug = ?)" : ""}`,
    )
    .bind(reason, savedBy, slug, ...(onlyIfNoHistory ? [slug] : []));
}

/** Returns the new post, or "exists" if the slug is taken. */
export async function createPost(
  db: D1Database,
  post: PostInput,
  savedBy: string,
): Promise<AdminPost | "exists"> {
  const [insert] = await db.batch([
    db
      .prepare(
        `INSERT INTO journal_posts (slug, title, date, summary, body_markdown, status)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT (slug) DO NOTHING`,
      )
      .bind(post.slug, post.title, post.date, post.summary, post.bodyMarkdown, post.status),
    recordRevision(db, post.slug, "created", savedBy, { onlyIfNoHistory: true }),
  ]);
  if (insert.meta.changes === 0) return "exists";

  const created = await getPostForAdmin(db, post.slug);
  if (!created) throw new Error(`Post "${post.slug}" was inserted but could not be read back.`);
  return created;
}

/** Updates everything but the slug. Returns null if there is no such post. */
export async function updatePost(
  db: D1Database,
  slug: string,
  post: PostInput,
  savedBy: string,
): Promise<AdminPost | null> {
  const previous = await getPostForAdmin(db, slug);
  if (!previous) return null;

  const reason: RevisionReason =
    previous.status === post.status ? "saved" : post.status === "published" ? "published" : "unpublished";

  const [update] = await db.batch([
    db
      .prepare(
        `UPDATE journal_posts
         SET title = ?, date = ?, summary = ?, body_markdown = ?, status = ?, updated_at = ${now}
         WHERE slug = ?`,
      )
      .bind(post.title, post.date, post.summary, post.bodyMarkdown, post.status, slug),
    recordRevision(db, slug, reason, savedBy),
  ]);
  if (update.meta.changes === 0) return null;
  return getPostForAdmin(db, slug);
}

export type RevisionSummary = {
  id: number;
  reason: RevisionReason;
  status: PostStatus;
  title: string;
  savedBy: string;
  savedAt: string;
  bodyLength: number;
};

export type Revision = PostInput & {
  id: number;
  reason: RevisionReason;
  savedBy: string;
  savedAt: string;
};

/** A post's history, newest first. */
export async function listRevisions(db: D1Database, slug: string): Promise<RevisionSummary[]> {
  const { results } = await db
    .prepare(
      `SELECT id, reason, status, title, saved_by AS savedBy, saved_at AS savedAt,
              length(body_markdown) AS bodyLength
       FROM journal_post_revisions
       WHERE slug = ?
       ORDER BY id DESC`,
    )
    .bind(slug)
    .all<RevisionSummary>();
  return results;
}

/** One revision of one post; null if the id belongs to another post. */
export async function getRevision(db: D1Database, slug: string, id: number): Promise<Revision | null> {
  const row = await db
    .prepare(
      `SELECT id, slug, title, date, summary, body_markdown AS bodyMarkdown, status, reason,
              saved_by AS savedBy, saved_at AS savedAt
       FROM journal_post_revisions
       WHERE slug = ? AND id = ?`,
    )
    .bind(slug, id)
    .first<Revision>();
  return row ?? null;
}

/** Deletes a draft, and its history with it. Published posts must be unpublished first. */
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
