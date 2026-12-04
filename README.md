# Sophos — Türkçe Felsefe Terimleri Sözlüğü

Next.js website for the [SophosTR dataset](https://github.com/lynicis/SophosTR-dataset): Turkish
philosophy terminology from REMOVED, served from Neon Postgres with hybrid search
— exact/prefix/full-text plus pgvector semantic similarity.

## Setup

```bash
bun install

# Import the dataset into Neon (schema + rows + locally computed embeddings).
# Defaults to the committed 500-entry sample (dataset/data/sample.csv);
# pass a private full-export CSV path to load all 7,107 entries.
bun run db:import
# or: bun run db:import /path/to/entries.csv

bun run dev
```

`DATABASE_URL` (Neon pooled connection string) is read from `.env.local`. The import generates
embeddings locally with `Xenova/multilingual-e5-small` (384 dims, cached under `~/.cache/huggingface`)
and stores them as `vector(384)` with an HNSW cosine index.

## Reviewed anonymous concepts migration

This optional PostgreSQL migration adds `public.anonymous_concepts` alongside the existing
tables. It does not switch the website to the anonymous dataset. The generated SQL is ignored by
Git and accepts the reviewed four-column anonymous export, not the full attributed CSV.

```bash
python3 scripts/build-anonymous-migration.py ../sophos-tr-dataset/data/entries.anonymous.csv

# Set DATABASE_URL to the target Neon branch's direct connection string, then apply:
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 -f sql/private/0001_anonymous_concepts.up.sql

# Roll back on the same branch only if needed. This deletes the anonymous table and its data.
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 -f sql/private/0001_anonymous_concepts.down.sql
```

Use a test branch first. The migration requires no extensions and never runs the legacy rebuild.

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
