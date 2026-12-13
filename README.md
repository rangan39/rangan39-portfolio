# rangan39 portfolio

A filesystem-style personal portfolio built with Next.js 16, TypeScript,
Tailwind CSS, and shadcn/ui conventions.

## Local development

```bash
npm install
npm run dev
npm run build
```

The development server runs at `http://localhost:3000`.

## Project structure

- `app/` — page shell, metadata, and global styles
- `components/portfolio-explorer.tsx` — interactive filesystem portfolio
- `components/ui/` — shadcn/ui-style primitives
- `lib/utils.ts` — shared class-name utility

## Journal

Journal posts are Markdown files served from `public/journal/`. To publish an
entry:

1. Add a Markdown file such as `public/journal/my-entry.md`.
2. Add its slug, title, ISO date, and short summary to `journalEntries` in
   `lib/journal.ts`.

The entry will appear under `journal/` in the portfolio explorer. Markdown
supports GitHub Flavored Markdown; embedded HTML is not rendered.
