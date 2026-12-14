-- Every save of a journal post, as it was saved. The admin shows these as
-- history and can load any of them back into the editor. Admin-only: no
-- public page or route reads this table.

CREATE TABLE journal_post_revisions (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  -- Deleting a draft deletes its history with it.
  slug           TEXT NOT NULL REFERENCES journal_posts (slug) ON DELETE CASCADE,
  title          TEXT NOT NULL,
  date           TEXT NOT NULL,
  summary        TEXT NOT NULL,
  body_markdown  TEXT NOT NULL,
  status         TEXT NOT NULL CHECK (status IN ('draft', 'published')),
  reason         TEXT NOT NULL CHECK (reason IN ('seeded', 'created', 'saved', 'published', 'unpublished')),
  -- Admin email, or "seed" for content loaded from git.
  saved_by       TEXT NOT NULL,
  saved_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX journal_post_revisions_by_post ON journal_post_revisions (slug, id DESC);

-- Give posts that already exist a starting point in their history.
INSERT INTO journal_post_revisions (slug, title, date, summary, body_markdown, status, reason, saved_by, saved_at)
SELECT slug, title, date, summary, body_markdown, status, 'seeded', 'seed', updated_at
FROM journal_posts;
