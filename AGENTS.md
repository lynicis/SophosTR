# Repository Guidelines

## Project Overview

Sophos is the website of a Turkish philosophy dictionary ("Sophos — Türkçe Felsefe Terimleri Sözlüğü"): a Next.js App Router site serving one normalized corpus — 6,230 deduplicated terms merged from REMOVED — from a single Neon Postgres table, with exact/prefix/full-text/typo-tolerant/pgvector search and ready-made e-reader dictionary downloads. Live at https://sophos-tr.lynicis.workers.dev. The corpus is REMOVED and REMOVED; the repo has no LICENSE file.

## Architecture & Data Flow

- **Single-table content model.** Everything reads `public.philosophy_terms` (created only by the import script): JSONB columns (`descriptions`, `aliases`, `cross_references`, `redirect_targets`, `in_other_langs`, …) plus derived columns — `definitions_text`/`aliases_text` (denormalized for search/snippets), `sort_order` (Turkish collation), a stored `tsvector` (term+aliases weight A, definitions weight B, GIN-indexed), and `vector(384)` embeddings. There are no other content tables and no migrations framework.
- **Data flow:** Hugging Face dataset (`Lynicis/sophos-tr-dataset`, JSON array or JSONL) → `scripts/import-philosophy-terms.mjs` (destructive rebuild: `DROP ... CASCADE`, DDL, batched inserts, then local embeddings via `Xenova/multilingual-e5-small`) → `lib/db.ts` queries → async server components. The e-reader artifacts in `public/downloads/` are prebuilt and linked from the homepage; the importer does not generate them.
- **Search pipeline** (`lib/db.ts`): the `TERM_FORMS` CTE emits one folded key per term and per alias; `SEARCH_ENTRIES` joins forms back to the table. Stages: exact key → prefix → full-text (`to_tsquery('simple', …)`, `ts_rank`) → trigram `%` did-you-mean → pgvector cosine (`<=>`, threshold 0.55) for "anlamca benzer terimler". Typeahead (`getSuggestions`) is the same CTE behind `/api/suggest`.
- **Turkish folding is a two-sided contract.** The SQL `conceptKey` expression must stay in sync with `lib/fold.ts`'s `fold()` (NFD, Turkish `ı/İ` handling, diacritic stripping, `*_\`#` removal). Change one without the other and search keys stop matching.
- **Rendering:** server components by default, querying the DB directly; only `components/search-box.tsx` and the theme components are `"use client"`. Homepage exports `revalidate = 3600` (ISR).

## Key Directories

- `app/` — App Router pages (`/`, `/search`, `/term/[slug]`, `/dictionary/[id]`), `/api/suggest` route, and Next metadata-convention assets (`icon.svg`, `favicon.ico`, `apple-icon.png` — the owl logo).
- `components/` — shared UI (search box with typeahead combobox, header/footer, badges, term links, report button).
- `lib/` — `db.ts` (all queries, typed row shapes) and `fold.ts` (text normalization + Turkish alphabet helpers).
- `scripts/` — `import-philosophy-terms.mjs` (DB rebuild) and `term-workflow.test.mjs` (workflow tests).
- `public/downloads/` — the five e-reader dictionary artifacts (StarDict, dictd, Kobo, Kindle MOBI, EPUB).

## Development Commands

```bash
bun install
bun run dev            # next dev (port 3000)
bun run typecheck      # tsc --noEmit
bun run lint           # eslint

curl -L -o /tmp/sample.json \
  https://huggingface.co/datasets/Lynicis/sophos-tr-dataset/resolve/main/data/sample.json
bun run db:import:terms /tmp/sample.json

# workflow tests (needs dev server running + populated DB)
BASE_URL=http://localhost:3000 node --test scripts/term-workflow.test.mjs

# alternate toolchain (Vite-based Next API reimplementation; shares app/, components/, lib/)
bun run dev:vinext     # port 3001
bun run build:vinext   # -> dist/
bun run deploy:vinext  # build + deploy the sophos-tr Cloudflare Worker
```

## Code Conventions & Common Patterns

- **Query pattern** (`lib/db.ts`): Neon tagged-template queries for parameterized values; `sql.unsafe` only for the internal SQL fragments (CTEs, snippet expression). Results are cast to local row types and mapped to page-facing shapes in TS, not SQL.
- **Count casts:** always `COUNT(*)::int` (and `SUM(...)::int`) — the driver returns bigint as a JS string, which silently breaks `toLocaleString` formatting and numeric handling.
- **JSONB unpacking:** nested corpus fields are flattened in `getTerm()` (`Object.entries` over `in_other_langs`, `.term` extraction from alias/cross-reference objects); queries use `jsonb_array_elements`/`jsonb_each` with lateral joins.
- **Styling:** Tailwind v4 with CSS-variable tokens in `app/globals.css` (warm paper/ink light, deep-ink dark via `.dark`); Inter (sans) + Fraunces (serif) via `next/font/google`; UI copy is Turkish, route names English.
- **TypeScript:** strict, `@/*` path alias to repo root, ESM throughout, no barrels — server pages import query helpers directly.
- **Commits:** the maintainer often has unrelated staged work; commit only the files you changed (e.g. via the eval `commit` namespace or pathspec commits), never `git add -A`.

## Important Files

- `lib/db.ts` — every DB query; exported functions: `getDictionaries`, `getDictionary`, `getStats`, `getWordOfDay`, `search`, `getSuggestions`, `getSimilarTerms`, `getTerm`, `getHeadwordSuggestions`, `getLetterCounts`, `getEntriesByLetter`.
- `lib/fold.ts` — `fold()`/`escapeLike()`/Turkish alphabet helpers; must match the SQL `conceptKey`.
- `scripts/import-philosophy-terms.mjs` — the only thing that creates the schema; validates and batch-inserts (200 rows), embeds in batches of 32.
- `app/page.tsx` — homepage plus the `DOWNLOADS` catalog (names, formats, sizes are hardcoded; update on corpus regeneration).
- `cloudflare.config.ts` — Worker `sophos-tr`, bindings `ASSETS`/`DATABASE_URL` (secret)/`VINEXT_KV_CACHE`.
- `.env.local` — `DATABASE_URL` (pooled) and `DATABASE_URL_UNPOOLED`; gitignored, never commit or print.

## Runtime/Tooling Preferences

- **Bun** is the package manager and script runner (`bun.lock`); the importer intentionally runs under **Node** with `--env-file=.env.local` (embedding pipeline).
- Dual toolchain: Next.js 16 (`dev`/`build`/`start`) and vinext (`dev:vinext`/`build:vinext`/`start:vinext`) share the same source; deployment to Cloudflare Workers goes through `bun run deploy:vinext`.
- After deploying, the Worker needs the `DATABASE_URL` secret set (`cf workers secrets update DATABASE_URL --worker sophos-tr --type secret_text`) — deploys don't create it.
- Neon config (`neon.ts`): non-default branches auto-expire after 7 days; direct (unpooled) connection for DDL, pooled for the app.

## Testing & QA

- One suite: `scripts/term-workflow.test.mjs` — `node:test` + `node:assert/strict`, HTTP-level integration tests against a **running** dev server with a **populated** Neon DB (aliases resolve to canonical terms, redirect terms render `bkz.` links, typo suggestions, letter browse, pgvector section, typeahead via `/api/suggest`). The file defaults `BASE_URL` to `http://localhost:3105`; the documented invocation passes port 3000 explicitly.
- No CI; no unit tests — verification is typecheck (`bun run typecheck`), lint (`bun run lint`), the workflow suite, and smoke-checking the deployed site.
- The importer is tested only by running it; it fails loudly on invalid/duplicate input before touching the database.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
