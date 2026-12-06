<div align="center">
  <img src="public/logo.svg" width="128" alt="Sophos logo: an owl of Athena on a red tile" />

# Sophos

**Türkçe Felsefe Terimleri Sözlüğü**

Searchable Turkish philosophy dictionary — 6,230 normalized terms merged from
REMOVED, with ready-made StarDict, Kobo, Kindle and EPUB builds.

[sophos-tr.lynicis.workers.dev](https://sophos-tr.lynicis.workers.dev)
</div>

## Status

Actively maintained personal project; the live site above runs the latest deploy.
The dictionary content is REMOVED and is intended for
research and language work — see [Dataset](#dataset).

## Why this exists

Four Turkish philosophy dictionaries, normalized into one deduplicated corpus:
aliases and redirects resolved into single terms, `bkz.` cross-references linked,
multilingual equivalents kept per definition. No other Turkish philosophy
dictionary ships a machine-readable normalized corpus plus ready-made e-reader
dictionaries.

Search is diacritics-insensitive across term and alias forms, with prefix,
full-text, trigram typo-tolerance, and pgvector semantic similarity. What it
deliberately does not do: no Turkish inflection generation, and foreign-language
equivalents are displayed but not indexed as lookup keys.

## Setup

Prerequisites: [Bun](https://bun.sh), a [Neon](https://neon.tech) Postgres
database, and `DATABASE_URL` (pooled connection string) in `.env.local`.

```bash
bun install

# fetch the corpus from the Hugging Face dataset (~22 MB JSON array)
mkdir -p source
curl -L -o source/sample.json \
  https://huggingface.co/datasets/Lynicis/sophos-tr-dataset/resolve/main/data/sample.json

# rebuild public.philosophy_terms: schema, rows, Turkish sort order and
# locally computed vector(384) embeddings (multilingual-e5-small); takes ~5 min
bun run db:import:terms source/sample.json

bun run dev
```

With the app running, verify search, term pages and dictionary browsing:

```bash
BASE_URL=http://localhost:3000 node --test scripts/term-workflow.test.mjs
```

## What's inside

- `/` — search-first home with Günün Terimi (deterministic daily pick), corpus
  stats and e-book dictionary downloads
- `/search?q=` — exact term/alias matches, prefix matches, definition full-text
  (weighted `tsvector`), trigram "did you mean", and pgvector
  "anlamca benzer terimler"
- `/term/[headword]` — every description of a term: definitions, foreign-language
  equivalents, aliases (`Karşılıklar`), `bkz.` cross-references and redirects,
  and pgvector nearest terms
- `/dictionary/sozluk` — alphabetical browse with Turkish letter tabs and
  pagination

## Running with vinext

The app also runs on [vinext](https://vinext.dev), a Vite-based reimplementation
of the Next.js API surface, sharing the same `app/`, `components/` and `lib/`
sources:

```bash
bun run dev:vinext     # vite dev on port 3001
bun run build:vinext   # production build into dist/
bun run start:vinext   # serve the production build
```

## Dataset

The corpus lives in
[Lynicis/sophos-tr-dataset](https://huggingface.co/datasets/Lynicis/sophos-tr-dataset)
on Hugging Face. Its definitions are REMOVED;
the content REMOVED.
