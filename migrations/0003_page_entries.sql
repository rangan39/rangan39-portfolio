-- Listing entries can now open a Markdown page from the pages table, for
-- project write-ups and similar. SQLite can't change a CHECK constraint in
-- place, so entries is rebuilt with the new kind and every row copied over.

-- Heading for project pages; about.txt has none.
ALTER TABLE pages ADD COLUMN title TEXT;

CREATE TABLE entries_next (
  id           TEXT PRIMARY KEY,
  folder_id    TEXT REFERENCES folders (id) ON DELETE RESTRICT,
  name         TEXT NOT NULL,
  path         TEXT NOT NULL,
  mode         TEXT NOT NULL,
  meta         TEXT NOT NULL,
  target_kind  TEXT NOT NULL CHECK (target_kind IN ('link', 'view', 'page')),
  href         TEXT,
  view         TEXT CHECK (view IN ('about', 'email', 'journal', 'quantumRng')),
  -- The page this entry opens; a page can't be deleted while an entry uses it.
  page_id      TEXT REFERENCES pages (id) ON DELETE RESTRICT,
  position     INTEGER NOT NULL,
  status       TEXT NOT NULL CHECK (status IN ('draft', 'published')),
  updated_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK (
    (target_kind = 'link' AND href IS NOT NULL AND view IS NULL AND page_id IS NULL) OR
    (target_kind = 'view' AND view IS NOT NULL AND href IS NULL AND page_id IS NULL) OR
    (target_kind = 'page' AND page_id IS NOT NULL AND href IS NULL AND view IS NULL)
  )
);

INSERT INTO entries_next (id, folder_id, name, path, mode, meta, target_kind, href, view, page_id, position, status, updated_at)
SELECT id, folder_id, name, path, mode, meta, target_kind, href, view, NULL, position, status, updated_at
FROM entries;

DROP TABLE entries;
ALTER TABLE entries_next RENAME TO entries;
CREATE INDEX entries_by_folder ON entries (folder_id, position);
CREATE UNIQUE INDEX entries_by_page ON entries (page_id) WHERE page_id IS NOT NULL;
