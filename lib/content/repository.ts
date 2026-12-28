import type {
  EmailContact,
  ExplorerEntry,
  ExplorerFolder,
  JournalEntry,
  ProsePage,
  SiteContent,
  ViewId,
} from "./types";
import { isSafeHref } from "./site-validation";

type FolderRow = { id: string; name: string; meta: string | null };

type EntryRow = {
  id: string;
  folder_id: string | null;
  name: string;
  path: string;
  mode: string;
  meta: string;
  target_kind: "link" | "view" | "page";
  href: string | null;
  view: ViewId | null;
  page_id: string | null;
};

const postCountToken = "{posts}";

// "{posts} entries" is the default journal meta; say "1 entry", not "1 entries".
function withPostCount(meta: string, postCount: number) {
  return meta
    .replaceAll(`${postCountToken} entries`, postCount === 1 ? "1 entry" : `${postCount} entries`)
    .replaceAll(postCountToken, String(postCount));
}

function toEntry(row: EntryRow, postCount: number): ExplorerEntry | null {
  const meta = withPostCount(row.meta, postCount);
  const common = { id: row.id, name: row.name, path: row.path, mode: row.mode, meta };
  if (row.target_kind === "link" && row.href) {
    // The admin only accepts http(s) links; this keeps any other value (a
    // javascript: URL, say) from ever reaching a visitor's page.
    if (!isSafeHref(row.href)) {
      console.error(`Entry "${row.id}" has an unsafe href and was left out of the listing. Fix it in the admin.`);
      return null;
    }
    return { ...common, target: { kind: "link", href: row.href } };
  }
  if (row.target_kind === "view" && row.view) {
    return { ...common, target: { kind: "view", view: row.view } };
  }
  if (row.target_kind === "page" && row.page_id) {
    return { ...common, target: { kind: "page", pageId: row.page_id } };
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
      "SELECT id, folder_id, name, path, mode, meta, target_kind, href, view, page_id FROM entries WHERE status = 'published' ORDER BY position",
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
      .map((row) => toEntry(row, postCount))
      .filter((entry): entry is ExplorerEntry => entry !== null);
    return {
      id: folder.id,
      name: folder.name,
      meta:
        folder.meta === null ? `${children.length} items` : withPostCount(folder.meta, postCount),
      children,
    };
  });

  const rootEntries = entryRows
    .filter((row) => row.folder_id === null)
    .map((row) => toEntry(row, postCount))
    .filter((entry): entry is ExplorerEntry => entry !== null);

  // A built-in view's content only ships when visitors can reach the view:
  // hiding email.txt also stops the addresses being sent to the browser.
  const views = visibleViews({ rootEntries, folders });
  return {
    rootEntries,
    folders,
    journalEntries: views.has("journal") ? journalEntries : [],
    contacts: views.has("email") ? contacts : [],
  };
}

/** The built-in views a visitor can open: published entries in published folders (or the root). */
export function visibleViews(site: Pick<SiteContent, "rootEntries" | "folders">): Set<ViewId> {
  return new Set(
    [...site.rootEntries, ...site.folders.flatMap((folder) => folder.children)].flatMap((entry) =>
      entry.target.kind === "view" ? [entry.target.view] : [],
    ),
  );
}

// SQL for "this built-in view is reachable by visitors".
const viewIsPublished = `EXISTS (
  SELECT 1 FROM entries
  LEFT JOIN folders ON folders.id = entries.folder_id
  WHERE entries.view = ? AND entries.status = 'published'
    AND (entries.folder_id IS NULL OR folders.status = 'published')
)`;

/** The Markdown body of a published post, or null if it is missing, a draft, or the journal is hidden. */
export async function getPublishedPostBody(
  db: D1Database,
  slug: string,
): Promise<string | null> {
  const row = await db
    .prepare(
      `SELECT body_markdown FROM journal_posts
       WHERE slug = ? AND status = 'published' AND ${viewIsPublished}`,
    )
    .bind(slug, "journal")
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

/**
 * A project page's Markdown, or null unless a published entry (in the root
 * or a published folder) opens it. Drafts and unlisted pages look missing.
 */
export async function getPublishedProjectPage(
  db: D1Database,
  pageId: string,
): Promise<ProsePage | null> {
  const row = await db
    .prepare(
      `SELECT pages.title, pages.lede_markdown, pages.body_markdown
       FROM pages
       JOIN entries ON entries.page_id = pages.id AND entries.target_kind = 'page'
       LEFT JOIN folders ON folders.id = entries.folder_id
       WHERE pages.id = ? AND entries.status = 'published'
         AND (entries.folder_id IS NULL OR folders.status = 'published')`,
    )
    .bind(pageId)
    .first<{ title: string | null; lede_markdown: string; body_markdown: string }>();
  return row
    ? { title: row.title, ledeMarkdown: row.lede_markdown, bodyMarkdown: row.body_markdown }
    : null;
}
