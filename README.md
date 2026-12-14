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

## Admin sign-in

`/admin` and `/api/admin/*` sit behind [Cloudflare Access](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/).
Access asks for sign-in; the Worker then verifies the `Cf-Access-Jwt-Assertion`
token itself (signature, issuer, AUD tag, expiry) and checks the email against
`ADMIN_EMAILS`, in `proxy.ts` and again in every admin page and handler. Until
`ACCESS_TEAM_DOMAIN` and `ACCESS_AUD` are set, the admin answers 503.
`npm run dev` skips the check and signs you in as `dev@localhost`; production
builds compile that branch out.

One-time setup in the Cloudflare dashboard:

1. Open **Zero Trust**. The first time, pick a team name: your team domain
   becomes `https://<team>.cloudflareaccess.com`.
2. **Access → Applications → Add an application → Self-hosted.** Add two
   destinations on `rangan39-portfolio.gaurav-ranganath.workers.dev`: path
   `admin` and path `api/admin`.
3. Add a policy: **Allow**, include **Emails** = your address. Leave **One-time
   PIN** as the login method (or add GitHub).
4. Save, then copy the application's **Audience (AUD) Tag**.
5. Put the team domain and AUD tag in `wrangler.jsonc` under `vars` and deploy.
   Neither value is secret.

## Project structure

- `app/page.tsx` — loads published content from D1 on the server
- `app/api/journal/[slug]/route.ts` — published post Markdown for the journal view
- `lib/content/` — content types and the D1 repository
- `lib/auth/` — Cloudflare Access token verification and admin guards
- `proxy.ts` — refuses admin requests without a valid Access token
- `app/admin/` — the admin (sign-in check and content counts for now)
- `components/portfolio-explorer.tsx` — filesystem shell and hash routing
- `components/documents/` — about, email, and journal views
- `components/qrng/` — the Quantum RNG app and its charts
- `components/ui/` — shadcn/ui-style primitives
- `wrangler.jsonc` — Worker name, compatibility settings, D1 binding and admin vars
- `worker/index.ts` — Cloudflare Worker entry point
