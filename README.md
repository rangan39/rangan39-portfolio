# rangan39 portfolio

A filesystem-style personal portfolio built with Next.js 16 (via vinext),
TypeScript, Tailwind CSS, and shadcn/ui conventions. It runs as a Cloudflare
Worker and reads its content from a D1 database.

## Local development

```bash
npm install
npm run db:setup:local   # create and seed the local D1 database
npm run dev
```

`db:setup:local` applies `migrations/` and loads the seed content. It only
inserts missing rows, so re-running it never overwrites local edits. To start
over, delete `.wrangler/state` and run it again.

```bash
npm test     # builds, then runs the Worker in workerd against a fresh D1
npm run lint
```

## Content

Visitors see only rows whose `status` is `published`; drafts stay in the
database and never reach the browser.

- `migrations/` — D1 schema (folders, entries, journal posts, pages, contacts)
- `content/site.ts` — seed data for the listing, journal index and contacts
- `content/journal/<slug>.md` — journal post bodies (GitHub Flavored
  Markdown; embedded HTML is not rendered)
- `content/pages/about.md` — about.txt: first paragraph is the lede

The `content/` folder seeds new databases and serves as a backup in git. Once
content is edited in the database, the database is the source of truth.

## Project structure

- `app/page.tsx` — loads published content from D1 on the server
- `app/api/journal/[slug]/route.ts` — published post Markdown for the journal view
- `lib/content/` — content types and the D1 repository
- `components/portfolio-explorer.tsx` — filesystem shell and hash routing
- `components/documents/` — about, email, and journal views
- `components/qrng/` — the Quantum RNG app and its charts
- `components/ui/` — shadcn/ui-style primitives
- `wrangler.jsonc` — Worker name, compatibility settings and D1 binding
- `worker/index.ts` — Cloudflare Worker entry point
