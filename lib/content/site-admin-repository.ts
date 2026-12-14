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

/** Returns false if there is no such page. */
export async function updatePage(db: D1Database, id: string, page: PageInput): Promise<boolean> {
  const result = await db
    .prepare(`UPDATE pages SET title = ?, lede_markdown = ?, body_markdown = ?, updated_at = ${now} WHERE id = ?`)
    .bind(page.title, page.ledeMarkdown, page.bodyMarkdown, id)
    .run();
  return result.meta.changes > 0;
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
): Promise<AdminEntry | "exists" | "no-folder"> {
  if (!(await folderExists(db, entry.folderId))) return "no-folder";
  const next = (await nextPosition(db, entry.folderId).first<{ next: number }>())?.next ?? 0;
  const result = await db
    .prepare(
      `INSERT INTO entries (id, folder_id, name, path, mode, meta, target_kind, href, view, position, status)
       VALUES (?, ?, ?, ?, ?, ?, 'link', ?, NULL, ?, ?)
       ON CONFLICT (id) DO NOTHING`,
    )
    .bind(entry.id, entry.folderId, entry.name, entry.path, entry.mode, entry.meta, entry.href, next, entry.status)
    .run();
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
): Promise<AdminEntry | "not-found" | "no-folder"> {
  const current = await getEntryForAdmin(db, id);
  if (!current) return "not-found";
  if (!(await folderExists(db, entry.folderId))) return "no-folder";

  const moved = current.folderId !== entry.folderId;
  const position = moved
    ? ((await nextPosition(db, entry.folderId).first<{ next: number }>())?.next ?? 0)
    : current.position;

  await db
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
    )
    .run();
  return (await getEntryForAdmin(db, id)) as AdminEntry;
}

/**
 * Deletes a draft link or project page (a page goes with its content).
 * Built-in views and published entries can't be deleted.
 */
export async function deleteEntry(
  db: D1Database,
  id: string,
): Promise<"deleted" | "not-found" | "published" | "built-in"> {
  const current = await getEntryForAdmin(db, id);
  if (!current) return "not-found";
  if (current.kind === "view") return "built-in";
  if (current.status !== "draft") return "published";
  await db.batch([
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
  ]);
  return (await getEntryForAdmin(db, entry.id)) as AdminEntry;
}

// ---------------------------------------------------------------- folders

export async function createFolder(db: D1Database, folder: FolderInput): Promise<"created" | "exists"> {
  const result = await db
    .prepare(
      `INSERT INTO folders (id, name, meta, position, status)
       VALUES (?, ?, ?, (SELECT coalesce(max(position) + 1, 0) FROM folders), ?)
       ON CONFLICT (id) DO NOTHING`,
    )
    .bind(folder.id, folder.name, folder.meta, folder.status)
    .run();
  return result.meta.changes > 0 ? "created" : "exists";
}

export async function updateFolder(db: D1Database, id: string, folder: FolderInput): Promise<boolean> {
  const result = await db
    .prepare(`UPDATE folders SET name = ?, meta = ?, status = ?, updated_at = ${now} WHERE id = ?`)
    .bind(folder.name, folder.meta, folder.status, id)
    .run();
  return result.meta.changes > 0;
}

/** Deletes an empty draft folder. */
export async function deleteFolder(
  db: D1Database,
  id: string,
): Promise<"deleted" | "not-found" | "published" | "not-empty"> {
  const folder = await db
    .prepare("SELECT status, (SELECT count(*) FROM entries WHERE folder_id = ?) AS entryCount FROM folders WHERE id = ?")
    .bind(id, id)
    .first<{ status: Status; entryCount: number }>();
  if (!folder) return "not-found";
  if (folder.status !== "draft") return "published";
  if (folder.entryCount > 0) return "not-empty";
  await db.prepare("DELETE FROM folders WHERE id = ? AND status = 'draft'").bind(id).run();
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
): Promise<"ok" | "mismatch"> {
  const table = scope === "folders" ? "folders" : "entries";
  const current =
    scope === "folders"
      ? await db.prepare("SELECT id FROM folders").all<{ id: string }>()
      : scope === "root"
        ? await db.prepare("SELECT id FROM entries WHERE folder_id IS NULL").all<{ id: string }>()
        : await db.prepare("SELECT id FROM entries WHERE folder_id = ?").bind(scope).all<{ id: string }>();

  const existing = new Set(current.results.map((row) => row.id));
  if (existing.size !== ids.length || !ids.every((id) => existing.has(id))) return "mismatch";

  await db.batch(
    ids.map((id, position) =>
      db.prepare(`UPDATE ${table} SET position = ?, updated_at = ${now} WHERE id = ?`).bind(position, id),
    ),
  );
  return "ok";
}
