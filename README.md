# Sophos — Türkçe Felsefe Terimleri Sözlüğü

Next.js website for the [SophosTR dataset](https://github.com/lynicis/SophosTR-dataset).
Search covers the dictionary source and the rewritten Sophos concepts in Neon Postgres.
Exact, prefix, full-text, and typo-tolerant search cover both; pgvector similarity uses the source entries.

## Setup

```bash
git submodule update --init
bun install

# On an empty database, first load a source CSV in the legacy import format.
# This command rebuilds the source tables; don't run it against an existing site database.
# bun run db:import /path/to/legacy-entries.csv

# Apply the concepts migration before starting the app (see below).
bun run dev
```

The app reads `DATABASE_URL` (Neon pooled connection string) from `.env.local`. The legacy
source importer computes `vector(384)` embeddings locally with `Xenova/multilingual-e5-small`.

## Merged concepts migration

Apply the dataset submodule's migration once per database before running this version of the app.
It loads 647 rewritten concepts into `public.anonymous_concepts` without modifying the source
dictionaries. The concepts appear in search and suggestions by headword or alias, and term pages
show their definitions and examples alongside any source entries. Dictionary browsing is unchanged.
Do not apply the raw dictionary migration for this workflow.

```bash
dataset_dir=$(git config -f .gitmodules --get submodule.sophos-tr-dataset.path)

# Set DATABASE_URL to the target Neon branch's direct connection string, then apply:
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 -f "$dataset_dir/sql/0001_anonymous_concepts.up.sql"

# To roll back, revert the app first, then run the guarded down migration on the same branch.
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 -f "$dataset_dir/sql/0001_anonymous_concepts.down.sql"
```

With the app running, verify search, term pages, and dictionary browsing with
`BASE_URL=http://localhost:3000 node --test scripts/concept-workflow.test.mjs`.

## Running with vinext

The app also runs on [vinext](https://vinext.dev), a Vite-based reimplementation of the Next.js API
surface. Both toolchains are installed and share the same `app/`, `components/`, and `lib/` sources;
no application code was changed for the migration.

```bash
bun run dev:vinext     # vite dev on port 3001
bun run build:vinext   # production build into dist/
bun run start:vinext   # serve the production build
```

The existing `bun run dev`, `build`, and `start` scripts still use Next.js, so you can compare the
two toolchains side by side. `vite.config.ts` contains the vinext plugin; `next.config.ts` is still
read by vinext for Next.js configuration. Generated output (`dist/`, `.vinext/`) is gitignored.

## What's inside

- `/` — search-first home with Günün Terimi (deterministic daily pick) and dictionary cards
- `/search?q=` — diacritics-insensitive search: exact headword matches, prefix matches,
  definition full-text (weighted `tsvector`), trigram "did you mean", and pgvector
  "anlamca benzer terimler"
- search box typeahead (`/api/suggest`) — as-you-type term recommendations with dictionary
  badges: word-start prefix matches with trigram fallback for typos; keyboard and ARIA combobox
- `/term/[headword]` — every entry for a term across dictionaries: definitions, foreign-language
  equivalents, `bkz.` cross-references, page numbers, and pgvector nearest terms
- `/dictionary/[id]` — alphabetical browse with Turkish letter tabs and pagination

Turkish text normalization (`lib/fold.ts`) is a faithful port of the dataset pipeline's
`fold()`, so search keys match the `*_normalized` columns. Route names are English; the UI is
Turkish.
