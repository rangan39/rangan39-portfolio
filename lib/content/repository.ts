import type {
  EmailContact,
  ExplorerEntry,
  ExplorerFolder,
  JournalEntry,
  ProsePage,
  SiteContent,
  ViewId,
} from "./types";

type FolderRow = { id: string; name: string; meta: string | null };

type EntryRow = {
  id: string;
  folder_id: string | null;
  name: string;
  path: string;
  mode: string;
  meta: string;
  target_kind: "link" | "view";
  href: string | null;
  view: ViewId | null;
};

const postCountToken = "{posts}";

function toEntry(row: EntryRow, postCount: number): ExplorerEntry {
  const meta = row.meta.replaceAll(postCountToken, String(postCount));
  const common = { id: row.id, name: row.name, path: row.path, mode: row.mode, meta };
  if (row.target_kind === "link" && row.href) {
    return { ...common, target: { kind: "link", href: row.href } };
  }
  if (row.target_kind === "view" && row.view) {
    return { ...common, target: { kind: "view", view: row.view } };
  }
  throw new Error(
    `Entry "${row.id}" has target_kind "${row.target_kind}" but no matching href/view. Fix the row in the entries table.`,
  );
}

/**
 * Loads what visitors may see. Drafts are filtered in SQL, and entries inside
 * a draft folder are dropped with it.
 */
export async function getPublishedSite(db: D1Database): Promise<SiteContent> {
  const [folderResult, entryResult, postResult, contactResult] = await db.batch([
    db.prepare(
      "SELECT id, name, meta FROM folders WHERE status = 'published' ORDER BY position",
    ),
    db.prepare(
      "SELECT id, folder_id, name, path, mode, meta, target_kind, href, view FROM entries WHERE status = 'published' ORDER BY position",
    ),
    db.prepare(
      "SELECT slug, title, date, summary FROM journal_posts WHERE status = 'published' ORDER BY date DESC, slug",
    ),
    db.prepare("SELECT type, label, address FROM contacts ORDER BY position"),
  ]);

  const folderRows = folderResult.results as FolderRow[];
  const entryRows = entryResult.results as EntryRow[];
  const journalEntries = postResult.results as JournalEntry[];
  const contacts = contactResult.results as EmailContact[];
  const postCount = journalEntries.length;

  const folders: ExplorerFolder[] = folderRows.map((folder) => {
    const children = entryRows
      .filter((row) => row.folder_id === folder.id)
      .map((row) => toEntry(row, postCount));
    return {
      id: folder.id,
      name: folder.name,
      meta:
        folder.meta?.replaceAll(postCountToken, String(postCount)) ??
        `${children.length} items`,
      children,
    };
  });

  return {
    rootEntries: entryRows
      .filter((row) => row.folder_id === null)
      .map((row) => toEntry(row, postCount)),
    folders,
    journalEntries,
    contacts,
  };
}

/** The Markdown body of a published post, or null if it is missing or a draft. */
export async function getPublishedPostBody(
  db: D1Database,
  slug: string,
): Promise<string | null> {
  const row = await db
    .prepare(
      "SELECT body_markdown FROM journal_posts WHERE slug = ? AND status = 'published'",
    )
    .bind(slug)
    .first<{ body_markdown: string }>();
  return row?.body_markdown ?? null;
}

export async function getPage(
  db: D1Database,
  id: string,
): Promise<ProsePage | null> {
  const row = await db
    .prepare("SELECT lede_markdown, body_markdown FROM pages WHERE id = ?")
    .bind(id)
    .first<{ lede_markdown: string; body_markdown: string }>();
  return row
    ? { ledeMarkdown: row.lede_markdown, bodyMarkdown: row.body_markdown }
    : null;
}

export type ContentCounts = Record<
  "folders" | "entries" | "journal_posts",
  { published: number; draft: number }
>;

/** Admin-only: how much content exists in each state. */
export async function getContentCounts(db: D1Database): Promise<ContentCounts> {
  const tables = ["folders", "entries", "journal_posts"] as const;
  const results = await db.batch(
    tables.map((table) =>
      db.prepare(
        `SELECT
           count(*) FILTER (WHERE status = 'published') AS published,
           count(*) FILTER (WHERE status = 'draft') AS draft
         FROM ${table}`,
      ),
    ),
  );
  return Object.fromEntries(
    tables.map((table, index) => [
      table,
      results[index].results[0] as { published: number; draft: number },
    ]),
  ) as ContentCounts;
}
