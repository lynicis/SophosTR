# Sophos — Türkçe Felsefe Terimleri Sözlüğü

Next.js website for the [SophosTR dataset](https://github.com/lynicis/SophosTR-dataset),
also published on [Hugging Face](https://huggingface.co/datasets/Lynicis/sophos-tr-dataset).
Search covers the normalized Sophos terms in Neon Postgres: exact, prefix, full-text,
and typo-tolerant search, plus pgvector similarity.

## Setup

```bash
bun install

# Load the normalized terms JSONL into Neon (rebuilds public.philosophy_terms
# with search columns, Turkish sort order, and locally computed vector(384)
# embeddings — multilingual-e5-small):
bun run db:import:terms source/philosophy_terms_words_normalized.jsonl

bun run dev
```

The app reads `DATABASE_URL` (Neon pooled connection string) from `.env.local`. It is the
site's only table; the legacy `entries`/`anonymous_concepts` tables were dropped.

With the app running, verify search, term pages, and dictionary browsing with
`BASE_URL=http://localhost:3000 node --test scripts/term-workflow.test.mjs`.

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

- `/` — search-first home with Günün Terimi (deterministic daily pick) and corpus stats
- `/search?q=` — diacritics-insensitive search: exact term/alias matches, prefix matches,
  definition full-text (weighted `tsvector`), trigram "did you mean", and pgvector
  "anlamca benzer terimler"
- search box typeahead (`/api/suggest`) — as-you-type term recommendations with dictionary
  badges: word-start prefix matches with trigram fallback for typos; keyboard and ARIA combobox
- `/term/[headword]` — every description of a term: definitions, foreign-language
  equivalents, aliases (`Karşılıklar`), `bkz.` cross-references and redirects, and
  pgvector nearest terms
- `/dictionary/sozluk` — alphabetical browse with Turkish letter tabs and pagination

Turkish text normalization (`lib/fold.ts`) is a faithful port of the dataset pipeline's
`fold()`, so search keys match the folded expressions the queries compute in SQL.

