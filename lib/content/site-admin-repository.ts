import type {
  ContactInput,
  EntryInput,
  FolderInput,
  PageInput,
  Status,
} from "./site-validation";
import type { ViewId } from "./types";

// Admin-only queries for the about page, contacts and listing. Unlike
// repository.ts these see drafts, so nothing here may run on a public page.

const now = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')";

export type AdminEntry = EntryInput & {
  kind: "link" | "view" | "page";
  view: ViewId | null;
  /** The page a "page" entry opens; its content is edited at /admin/pages/<id>. */
  pageId: string | null;
  position: number;
};

export type AdminFolder = FolderInput & { position: number; entryCount: number };

export type AdminListing = { folders: AdminFolder[]; entries: AdminEntry[] };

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
  position: number;
  status: Status;
};

function toEntry(row: EntryRow): AdminEntry {
  return {
    id: row.id,
    folderId: row.folder_id,
    name: row.name,
    path: row.path,
    mode: row.mode,
    meta: row.meta,
    kind: row.target_kind,
    href: row.href,
    view: row.view,
    pageId: row.page_id,
    position: row.position,
    status: row.status,
  };
}

const entryColumns = "id, folder_id, name, path, mode, meta, target_kind, href, view, page_id, position, status";

// ---------------------------------------------------------------- history

type Target = "entry" | "folder";

// The row as JSON, for the listing log. Column names match the admin types.
const rowJson: Record<Target, { table: string; json: string }> = {
  entry: {
    table: "entries",
    json: `json_object('id', id, 'folderId', folder_id, 'name', name, 'path', path, 'mode', mode,
      'meta', meta, 'kind', target_kind, 'href', href, 'view', view, 'pageId', page_id,
      'position', position, 'status', status)`,
  },
  folder: {
    table: "folders",
    json: "json_object('id', id, 'name', name, 'meta', meta, 'position', position, 'status', status)",
  },
};

const snapshot = (target: Target) => `(SELECT ${rowJson[target].json} FROM ${rowJson[target].table} WHERE id = ?)`;

/** Starts a log row with the target as it is now. Batch it before the change. */
function logBefore(db: D1Database, target: Target, id: string, action: "updated" | "deleted", by: string) {
  return db
    .prepare(
      `INSERT INTO listing_changes (target_kind, target_id, action, before_json, changed_by)
       VALUES (?, ?, ?, ${snapshot(target)}, ?)`,
    )
    .bind(target, id, action, id, by);
}

/** Fills in the "after" of the row logBefore started. Batch it right after the change. */
function logAfter(db: D1Database, target: Target, id: string) {
  return db
    .prepare(`UPDATE listing_changes SET after_json = ${snapshot(target)} WHERE id = last_insert_rowid()`)
    .bind(id);
}

/** Logs a target that was just created. Batch it after the insert; logs nothing if the insert didn't happen. */
function logCreated(db: D1Database, target: Target, id: string, by: string) {
  const { table, json } = rowJson[target];
  return db
    .prepare(
      `INSERT INTO listing_changes (target_kind, target_id, action, after_json, changed_by)
       SELECT ?, id, 'created', ${json}, ? FROM ${table} WHERE id = ? AND changes() > 0`,
    )
    .bind(target, by, id);
}

// ---------------------------------------------------------------- pages and contacts

export type AdminPage = PageInput & {
  /** True when a listing entry opens this page (a project page, not about.txt). */
  isProjectPage: boolean;
  /** The entry that opens it, for links back to the listing. */
  entryId: string | null;
};

export async function getPageForAdmin(db: D1Database, id: string): Promise<AdminPage | null> {
  const row = await db
    .prepare(
      `SELECT pages.title, pages.lede_markdown AS ledeMarkdown, pages.body_markdown AS bodyMarkdown,
              entries.id AS entryId
       FROM pages LEFT JOIN entries ON entries.page_id = pages.id
       WHERE pages.id = ?`,
    )
    .bind(id)
    .first<PageInput & { entryId: string | null }>();
  return row ? { ...row, isProjectPage: row.entryId !== null } : null;
}

/** Copies a page as it now stands into its history. Batch it with the write it records. */
function recordPageRevision(db: D1Database, id: string, reason: "created" | "saved", savedBy: string) {
  return db
    .prepare(
      `INSERT INTO page_revisions (page_id, title, lede_markdown, body_markdown, reason, saved_by)
       SELECT id, title, lede_markdown, body_markdown, ?, ? FROM pages WHERE id = ?`,
    )
    .bind(reason, savedBy, id);
}

/** Saves a page and records the revision together. Returns false if there is no such page. */
export async function updatePage(db: D1Database, id: string, page: PageInput, savedBy: string): Promise<boolean> {
  const [update] = await db.batch([
    db
      .prepare(`UPDATE pages SET title = ?, lede_markdown = ?, body_markdown = ?, updated_at = ${now} WHERE id = ?`)
      .bind(page.title, page.ledeMarkdown, page.bodyMarkdown, id),
    recordPageRevision(db, id, "saved", savedBy),
  ]);
  return update.meta.changes > 0;
}

export type PageRevisionSummary = {
  id: number;
  reason: "seeded" | "created" | "saved";
  title: string | null;
  savedBy: string;
  savedAt: string;
  bodyLength: number;
};

export type PageRevision = PageInput & Omit<PageRevisionSummary, "bodyLength">;

/** A page's history, newest first. */
export async function listPageRevisions(db: D1Database, pageId: string): Promise<PageRevisionSummary[]> {
  const { results } = await db
    .prepare(
      `SELECT id, reason, title, saved_by AS savedBy, saved_at AS savedAt, length(body_markdown) AS bodyLength
       FROM page_revisions WHERE page_id = ? ORDER BY id DESC`,
    )
    .bind(pageId)
    .all<PageRevisionSummary>();
  return results;
}

/** One revision of one page; null if the id belongs to another page. */
export async function getPageRevision(db: D1Database, pageId: string, id: number): Promise<PageRevision | null> {
  const row = await db
    .prepare(
      `SELECT id, reason, title, lede_markdown AS ledeMarkdown, body_markdown AS bodyMarkdown,
              saved_by AS savedBy, saved_at AS savedAt
       FROM page_revisions WHERE page_id = ? AND id = ?`,
    )
    .bind(pageId, id)
    .first<PageRevision>();
  return row ?? null;
}

export async function listContactsForAdmin(db: D1Database): Promise<ContactInput[]> {
  const { results } = await db
    .prepare("SELECT type, label, address FROM contacts ORDER BY position")
    .all<ContactInput>();
  return results;
}

export async function updateContacts(db: D1Database, contacts: ContactInput[]) {
  await db.batch(
    contacts.map((contact) =>
      db
        .prepare("UPDATE contacts SET label = ?, address = ? WHERE type = ?")
        .bind(contact.label, contact.address, contact.type),
    ),
  );
}

// ---------------------------------------------------------------- listing

export async function getListingForAdmin(db: D1Database): Promise<AdminListing> {
  const [folderResult, entryResult] = await db.batch([
    db.prepare(
      `SELECT folders.id, folders.name, folders.meta, folders.status, folders.position,
              (SELECT count(*) FROM entries WHERE entries.folder_id = folders.id) AS entryCount
       FROM folders ORDER BY folders.position, folders.id`,
    ),
    db.prepare(`SELECT ${entryColumns} FROM entries ORDER BY position, id`),
  ]);
  return {
    folders: folderResult.results as AdminFolder[],
    entries: (entryResult.results as EntryRow[]).map(toEntry),
  };
}

export async function getEntryForAdmin(db: D1Database, id: string): Promise<AdminEntry | null> {
  const row = await db.prepare(`SELECT ${entryColumns} FROM entries WHERE id = ?`).bind(id).first<EntryRow>();
  return row ? toEntry(row) : null;
}

async function folderExists(db: D1Database, folderId: string | null) {
  if (folderId === null) return true;
  return Boolean(await db.prepare("SELECT 1 FROM folders WHERE id = ?").bind(folderId).first());
}

function nextPosition(db: D1Database, folderId: string | null) {
  return folderId === null
    ? db.prepare("SELECT coalesce(max(position) + 1, 0) AS next FROM entries WHERE folder_id IS NULL")
    : db.prepare("SELECT coalesce(max(position) + 1, 0) AS next FROM entries WHERE folder_id = ?").bind(folderId);
}

/** Adds a link entry at the end of its folder. */
export async function createLinkEntry(
  db: D1Database,
  entry: EntryInput,
  changedBy: string,
): Promise<AdminEntry | "exists" | "no-folder"> {
  if (!(await folderExists(db, entry.folderId))) return "no-folder";
  const next = (await nextPosition(db, entry.folderId).first<{ next: number }>())?.next ?? 0;
  const [result] = await db.batch([
    db
      .prepare(
        `INSERT INTO entries (id, folder_id, name, path, mode, meta, target_kind, href, view, position, status)
         VALUES (?, ?, ?, ?, ?, ?, 'link', ?, NULL, ?, ?)
         ON CONFLICT (id) DO NOTHING`,
      )
      .bind(entry.id, entry.folderId, entry.name, entry.path, entry.mode, entry.meta, entry.href, next, entry.status),
    logCreated(db, "entry", entry.id, changedBy),
  ]);
  if (result.meta.changes === 0) return "exists";
  return getEntryForAdmin(db, entry.id) as Promise<AdminEntry>;
}

/**
 * Saves an entry. Built-in views keep their view; links get the new href.
 * Moving to another folder puts the entry at the end of that folder.
 */
export async function updateEntry(
  db: D1Database,
  id: string,
  entry: EntryInput,
  changedBy: string,
): Promise<AdminEntry | "not-found" | "no-folder"> {
  const current = await getEntryForAdmin(db, id);
  if (!current) return "not-found";
  if (!(await folderExists(db, entry.folderId))) return "no-folder";

  const moved = current.folderId !== entry.folderId;
  const position = moved
    ? ((await nextPosition(db, entry.folderId).first<{ next: number }>())?.next ?? 0)
    : current.position;

  await db.batch([
    logBefore(db, "entry", id, "updated", changedBy),
    db
      .prepare(
        `UPDATE entries
         SET folder_id = ?, name = ?, path = ?, mode = ?, meta = ?, href = ?, position = ?, status = ?, updated_at = ${now}
         WHERE id = ?`,
      )
      .bind(
        entry.folderId,
        entry.name,
        entry.path,
        entry.mode,
        entry.meta,
        current.kind === "link" ? entry.href : null,
        position,
        entry.status,
        id,
      ),
    logAfter(db, "entry", id),
  ]);
  return (await getEntryForAdmin(db, id)) as AdminEntry;
}

/**
 * Deletes a draft link or project page (a page goes with its content).
 * Built-in views and published entries can't be deleted.
 */
export async function deleteEntry(
  db: D1Database,
  id: string,
  changedBy: string,
): Promise<"deleted" | "not-found" | "published" | "built-in"> {
  const current = await getEntryForAdmin(db, id);
  if (!current) return "not-found";
  if (current.kind === "view") return "built-in";
  if (current.status !== "draft") return "published";
  await db.batch([
    logBefore(db, "entry", id, "deleted", changedBy),
    db.prepare("DELETE FROM entries WHERE id = ? AND status = 'draft' AND target_kind IN ('link', 'page')").bind(id),
    ...(current.pageId ? [db.prepare("DELETE FROM pages WHERE id = ?").bind(current.pageId)] : []),
  ]);
  return "deleted";
}

/**
 * Adds a project page: a page entry at the end of its folder plus an empty
 * page (id = entry id) to write in. Both are created together or not at all.
 */
export async function createPageEntry(
  db: D1Database,
  entry: EntryInput,
  title: string,
  changedBy: string,
): Promise<AdminEntry | "exists" | "no-folder"> {
  if (!(await folderExists(db, entry.folderId))) return "no-folder";
  const taken = await db
    .prepare("SELECT 1 FROM entries WHERE id = ?1 UNION SELECT 1 FROM pages WHERE id = ?1")
    .bind(entry.id)
    .first();
  if (taken) return "exists";

  const next = (await nextPosition(db, entry.folderId).first<{ next: number }>())?.next ?? 0;
  await db.batch([
    db
      .prepare("INSERT INTO pages (id, title, lede_markdown, body_markdown) VALUES (?, ?, '', '')")
      .bind(entry.id, title),
    db
      .prepare(
        `INSERT INTO entries (id, folder_id, name, path, mode, meta, target_kind, href, view, page_id, position, status)
         VALUES (?, ?, ?, ?, ?, ?, 'page', NULL, NULL, ?, ?, ?)`,
      )
      .bind(entry.id, entry.folderId, entry.name, entry.path, entry.mode, entry.meta, entry.id, next, entry.status),
    logCreated(db, "entry", entry.id, changedBy),
    recordPageRevision(db, entry.id, "created", changedBy),
  ]);
  return (await getEntryForAdmin(db, entry.id)) as AdminEntry;
}

// ---------------------------------------------------------------- folders

export async function createFolder(
  db: D1Database,
  folder: FolderInput,
  changedBy: string,
): Promise<"created" | "exists"> {
  const [result] = await db.batch([
    db
      .prepare(
        `INSERT INTO folders (id, name, meta, position, status)
         VALUES (?, ?, ?, (SELECT coalesce(max(position) + 1, 0) FROM folders), ?)
         ON CONFLICT (id) DO NOTHING`,
      )
      .bind(folder.id, folder.name, folder.meta, folder.status),
    logCreated(db, "folder", folder.id, changedBy),
  ]);
  return result.meta.changes > 0 ? "created" : "exists";
}

export async function updateFolder(
  db: D1Database,
  id: string,
  folder: FolderInput,
  changedBy: string,
): Promise<boolean> {
  if (!(await db.prepare("SELECT 1 FROM folders WHERE id = ?").bind(id).first())) return false;
  await db.batch([
    logBefore(db, "folder", id, "updated", changedBy),
    db
      .prepare(`UPDATE folders SET name = ?, meta = ?, status = ?, updated_at = ${now} WHERE id = ?`)
      .bind(folder.name, folder.meta, folder.status, id),
    logAfter(db, "folder", id),
  ]);
  return true;
}

/** Deletes an empty draft folder. */
export async function deleteFolder(
  db: D1Database,
  id: string,
  changedBy: string,
): Promise<"deleted" | "not-found" | "published" | "not-empty"> {
  const folder = await db
    .prepare("SELECT status, (SELECT count(*) FROM entries WHERE folder_id = ?) AS entryCount FROM folders WHERE id = ?")
    .bind(id, id)
    .first<{ status: Status; entryCount: number }>();
  if (!folder) return "not-found";
  if (folder.status !== "draft") return "published";
  if (folder.entryCount > 0) return "not-empty";
  await db.batch([
    logBefore(db, "folder", id, "deleted", changedBy),
    db.prepare("DELETE FROM folders WHERE id = ? AND status = 'draft'").bind(id),
  ]);
  return "deleted";
}

// ---------------------------------------------------------------- order

/**
 * Sets the order of the folders ("folders"), the root entries ("root") or a
 * folder's entries (its id). `ids` must list exactly the items in that scope.
 */
export async function reorder(
  db: D1Database,
  scope: string,
  ids: string[],
  changedBy: string,
): Promise<"ok" | "mismatch"> {
  const table = scope === "folders" ? "folders" : "entries";
  const current =
    scope === "folders"
      ? await db.prepare("SELECT id FROM folders ORDER BY position, id").all<{ id: string }>()
      : scope === "root"
        ? await db.prepare("SELECT id FROM entries WHERE folder_id IS NULL ORDER BY position, id").all<{ id: string }>()
        : await db
            .prepare("SELECT id FROM entries WHERE folder_id = ? ORDER BY position, id")
            .bind(scope)
            .all<{ id: string }>();

  const existing = new Set(current.results.map((row) => row.id));
  if (existing.size !== ids.length || !ids.every((id) => existing.has(id))) return "mismatch";

  const before = current.results.map((row) => row.id);
  await db.batch([
    ...ids.map((id, position) =>
      db.prepare(`UPDATE ${table} SET position = ?, updated_at = ${now} WHERE id = ?`).bind(position, id),
    ),
    // One log row per reorder: the scope's order before and after.
    db
      .prepare(
        `INSERT INTO listing_changes (target_kind, target_id, action, before_json, after_json, changed_by)
         VALUES (?, ?, 'reordered', ?, ?, ?)`,
      )
      .bind(scope === "folders" ? "folder" : "entry", scope, JSON.stringify(before), JSON.stringify(ids), changedBy),
  ]);
  return "ok";
}

// ---------------------------------------------------------------- listing log

export type ListingChange = {
  id: number;
  targetKind: Target;
  targetId: string;
  action: "created" | "updated" | "deleted" | "reordered";
  before: unknown;
  after: unknown;
  changedBy: string;
  changedAt: string;
};

/** The most recent listing changes, newest first. */
export async function listListingChanges(db: D1Database, limit = 200): Promise<ListingChange[]> {
  const { results } = await db
    .prepare(
      `SELECT id, target_kind, target_id, action, before_json, after_json, changed_by, changed_at
       FROM listing_changes ORDER BY id DESC LIMIT ?`,
    )
    .bind(Math.max(1, Math.min(limit, 1000)))
    .all<{
      id: number;
      target_kind: Target;
      target_id: string;
      action: ListingChange["action"];
      before_json: string | null;
      after_json: string | null;
      changed_by: string;
      changed_at: string;
    }>();
  return results.map((row) => ({
    id: row.id,
    targetKind: row.target_kind,
    targetId: row.target_id,
    action: row.action,
    before: row.before_json ? JSON.parse(row.before_json) : null,
    after: row.after_json ? JSON.parse(row.after_json) : null,
    changedBy: row.changed_by,
    changedAt: row.changed_at,
  }));
}

