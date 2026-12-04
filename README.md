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

## What's inside

- `/` — search-first home with Günün Terimi (deterministic daily pick) and dictionary cards
- `/search?q=` — diacritics-insensitive search: exact headword matches, prefix matches,
  definition full-text (weighted `tsvector`), trigram "did you mean", and pgvector
  "anlamca benzer terimler"
- `/term/[headword]` — every entry for a term across dictionaries: definitions, foreign-language
  equivalents, `bkz.` cross-references, page numbers, and pgvector nearest terms
- `/dictionary/[id]` — alphabetical browse with Turkish letter tabs and pagination

Turkish text normalization (`lib/fold.ts`) is a faithful port of the dataset pipeline's
`fold()`, so search keys match the `*_normalized` columns. Route names are English; the UI is
Turkish.
