-- History for the rest of the site's content.
-- Admin-only: no public page or route reads these tables.

-- Every save of a prose page (about.txt and project pages), as saved.
CREATE TABLE page_revisions (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  -- Deleting a project page deletes its history with it.
  page_id        TEXT NOT NULL REFERENCES pages (id) ON DELETE CASCADE,
  title          TEXT,
  lede_markdown  TEXT NOT NULL,
  body_markdown  TEXT NOT NULL,
  reason         TEXT NOT NULL CHECK (reason IN ('seeded', 'created', 'saved')),
  -- Admin email, or "seed" for content that predates history.
  saved_by       TEXT NOT NULL,
  saved_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX page_revisions_by_page ON page_revisions (page_id, id DESC);

-- Pages that already exist get a starting point in their history.
INSERT INTO page_revisions (page_id, title, lede_markdown, body_markdown, reason, saved_by, saved_at)
SELECT id, title, lede_markdown, body_markdown, 'seeded', 'seed', updated_at
FROM pages;

-- A log of every change to the listing: what changed, who changed it, and
-- the entry or folder as it was before and after (JSON). Rows outlive the
-- entries they describe, so there's no foreign key.
CREATE TABLE listing_changes (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  target_kind  TEXT NOT NULL CHECK (target_kind IN ('entry', 'folder')),
  target_id    TEXT NOT NULL,
  action       TEXT NOT NULL CHECK (action IN ('created', 'updated', 'deleted', 'reordered')),
  before_json  TEXT,
  after_json   TEXT,
  changed_by   TEXT NOT NULL,
  changed_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX listing_changes_by_time ON listing_changes (id DESC);
CREATE INDEX listing_changes_by_target ON listing_changes (target_kind, target_id, id DESC);
