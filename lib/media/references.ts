// Where an uploaded image is used, so deleting it can't silently break a page.

export type MediaReference = { kind: "journal post" | "page"; id: string; title: string };

export async function findMediaReferences(db: D1Database, url: string): Promise<MediaReference[]> {
  // Keys only contain [a-z0-9/.-], so the URL has no LIKE wildcards to escape.
  const pattern = `%${url}%`;
  const [posts, pages] = await db.batch([
    db
      .prepare("SELECT slug AS id, title FROM journal_posts WHERE body_markdown LIKE ?1 OR summary LIKE ?1")
      .bind(pattern),
    db
      .prepare(
        "SELECT id, coalesce(title, id) AS title FROM pages WHERE body_markdown LIKE ?1 OR lede_markdown LIKE ?1",
      )
      .bind(pattern),
  ]);
  return [
    ...(posts.results as { id: string; title: string }[]).map((row) => ({ kind: "journal post" as const, ...row })),
    ...(pages.results as { id: string; title: string }[]).map((row) => ({ kind: "page" as const, ...row })),
  ];
}
