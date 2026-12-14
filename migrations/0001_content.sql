-- Content the explorer lists. Visitors only ever see rows with
-- status = 'published'; drafts are for the admin.

CREATE TABLE folders (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  -- NULL shows "<n> items". "{posts}" is replaced by the published post count.
  meta        TEXT,
  position    INTEGER NOT NULL,
  status      TEXT NOT NULL CHECK (status IN ('draft', 'published')),
  updated_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE entries (
  -- Also the URL hash that opens the entry, e.g. #about.
  id           TEXT PRIMARY KEY,
  -- NULL means the entry sits at the root of the listing.
  folder_id    TEXT REFERENCES folders (id) ON DELETE RESTRICT,
  name         TEXT NOT NULL,
  path         TEXT NOT NULL,
  mode         TEXT NOT NULL,
  -- "{posts}" is replaced by the published post count.
  meta         TEXT NOT NULL,
  target_kind  TEXT NOT NULL CHECK (target_kind IN ('link', 'view')),
  href         TEXT,
  view         TEXT CHECK (view IN ('about', 'email', 'journal', 'quantumRng')),
  position     INTEGER NOT NULL,
  status       TEXT NOT NULL CHECK (status IN ('draft', 'published')),
  updated_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK (
    (target_kind = 'link' AND href IS NOT NULL AND view IS NULL) OR
    (target_kind = 'view' AND view IS NOT NULL AND href IS NULL)
  )
);

CREATE INDEX entries_by_folder ON entries (folder_id, position);

CREATE TABLE journal_posts (
  slug           TEXT PRIMARY KEY CHECK (slug GLOB '[a-z0-9]*' AND slug NOT GLOB '*[^a-z0-9-]*'),
  title          TEXT NOT NULL,
  -- ISO date shown on the post, e.g. 2026-12-14.
  date           TEXT NOT NULL,
  summary        TEXT NOT NULL,
  body_markdown  TEXT NOT NULL,
  status         TEXT NOT NULL CHECK (status IN ('draft', 'published')),
  updated_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX journal_posts_by_date ON journal_posts (status, date DESC);

-- Prose views such as about.txt: a lede paragraph, then the body.
CREATE TABLE pages (
  id             TEXT PRIMARY KEY,
  lede_markdown  TEXT NOT NULL,
  body_markdown  TEXT NOT NULL,
  updated_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE contacts (
  type      TEXT PRIMARY KEY CHECK (type IN ('personal', 'work')),
  label     TEXT NOT NULL,
  address   TEXT NOT NULL,
  position  INTEGER NOT NULL
);
