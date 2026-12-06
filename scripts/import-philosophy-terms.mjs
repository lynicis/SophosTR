// Import the normalized terms into the Neon Postgres database:
// schema + rows + locally computed pgvector embeddings (multilingual-e5-small).
//
//   node --env-file=.env.local scripts/import-philosophy-terms.mjs <terms file>
//
// The input is either the dataset's JSONL export or the Hugging Face
// dataset's JSON array (data/sample.json). Rebuilds public.philosophy_terms.

import { neon } from "@neondatabase/serverless"
import { readFile } from "node:fs/promises"

const jsonlPath = process.argv[2]
if (!jsonlPath) {
  console.error("Usage: node --env-file=.env.local scripts/import-philosophy-terms.mjs <jsonl>")
  process.exit(1)
}

const sql = neon(process.env.DATABASE_URL)

// Folded search key, same expression lib/db.ts computes for term/alias keys.
const FOLD = (col) =>
  `btrim(regexp_replace(regexp_replace(translate(lower(normalize(${col}, NFD)), 'ı*_\`#', 'i'),
    U&'[\\0300-\\036f]', '', 'g'), '[[:space:]]+', ' ', 'g'))`

const DDL = `
DROP TABLE IF EXISTS philosophy_terms CASCADE;
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE philosophy_terms (
  term             text PRIMARY KEY CHECK (btrim(term) <> ''),
  descriptions     jsonb NOT NULL CHECK (jsonb_typeof(descriptions) = 'array'),
  aliases          jsonb NOT NULL CHECK (jsonb_typeof(aliases) = 'array'),
  cross_references jsonb NOT NULL CHECK (jsonb_typeof(cross_references) = 'array'),
  redirect_targets jsonb NOT NULL CHECK (jsonb_typeof(redirect_targets) = 'array'),
  in_other_langs   jsonb NOT NULL CHECK (jsonb_typeof(in_other_langs) = 'object'),
  original_terms   jsonb NOT NULL CHECK (jsonb_typeof(original_terms) = 'array'),
  record_ids       jsonb NOT NULL CHECK (jsonb_typeof(record_ids) = 'array'),
  definitions_text text NOT NULL DEFAULT '',
  aliases_text     text NOT NULL DEFAULT '',
  sort_order       integer NOT NULL,
  search tsvector GENERATED ALWAYS AS (
    setweight(to_tsvector('simple', coalesce(${FOLD("term || ' ' || aliases_text")}, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(${FOLD("definitions_text")}, '')), 'B')
  ) STORED,
  embedding vector(384)
);

CREATE INDEX idx_philosophy_terms_search ON philosophy_terms USING gin (search);
CREATE INDEX idx_philosophy_terms_term_trgm ON philosophy_terms USING gin (${FOLD("term")} gin_trgm_ops)`

const COLUMNS = ["term", "descriptions", "aliases", "cross_references", "redirect_targets", "in_other_langs", "original_terms", "record_ids"]

console.log("Reading terms…")
const raw = await readFile(jsonlPath, "utf8")
// accepts the JSONL export, or the Hugging Face dataset's JSON array (data/sample.json)
const rows = raw.trimStart().startsWith("[")
  ? JSON.parse(raw)
  : raw.split(/\r?\n/).filter((l) => l.trim()).map((line, i) => {
      try {
        return JSON.parse(line)
      } catch (e) {
        throw new Error(`Invalid JSON at line ${i + 1}: ${e.message}`)
      }
    })
const terms = []
const seen = new Set()
const ARRAY_COLUMNS = ["descriptions", "aliases", "cross_references", "redirect_targets", "original_terms", "record_ids"]

for (const [i, row] of rows.entries()) {
  for (const col of COLUMNS) {
    if (!(col in row)) throw new Error(`Missing "${col}" at entry ${i + 1}`)
  }
  if (typeof row.term !== "string" || !row.term.trim()) throw new Error(`Empty term at entry ${i + 1}`)
  for (const col of ARRAY_COLUMNS) {
    if (!Array.isArray(row[col])) throw new Error(`Expected array for "${col}" at entry ${i + 1}`)
  }
  if (row.in_other_langs === null || typeof row.in_other_langs !== "object" || Array.isArray(row.in_other_langs)) {
    throw new Error(`Expected object for "in_other_langs" at entry ${i + 1}`)
  }
  if (seen.has(row.term)) throw new Error(`Duplicate term at entry ${i + 1}: ${row.term}`)
  seen.add(row.term)
  // denormalized text columns for search: full-text index, snippets, embeddings
  row.definitions_text = row.descriptions.map((d) => d.description).join("\n")
  row.aliases_text = row.aliases.map((a) => a.term).join(" ")
  terms.push(row)
}
console.log(`Parsed ${terms.length} terms`)

// Turkish collation order, stored as sort_order
const sortOrder = new Map()
;[...terms].map((t) => t.term).sort((a, b) => a.localeCompare(b, "tr"))
  .forEach((t, idx) => sortOrder.set(t, idx))

console.log("Creating schema…")
for (const stmt of DDL.split(";\n").map((s) => s.trim()).filter(Boolean)) {
  await sql.query(stmt)
}

const BATCH = 200
for (let pos = 0; pos < terms.length; pos += BATCH) {
  const batch = terms.slice(pos, pos + BATCH)
  const params = []
  const values = batch.map((t) => {
    const base = params.length
    for (const col of COLUMNS) params.push(col === "term" ? t[col] : JSON.stringify(t[col]))
    params.push(t.definitions_text, t.aliases_text, sortOrder.get(t.term))
    return `(${Array.from({ length: 11 }, (_, i) => `$${base + i + 1}`).join(",")})`
  }).join(",")
  await sql.query(
    `INSERT INTO philosophy_terms (${COLUMNS.join(",")}, definitions_text, aliases_text, sort_order)
     VALUES ${values}`,
    params,
  )
  process.stdout.write(`\r  terms ${Math.min(pos + BATCH, terms.length)}/${terms.length}`)
}
console.log("")

const HF_MODEL_ID = "Xenova/multilingual-e5-small"
const HF_MODEL_REVISION = "761b726dd34fb83930e26aab4e9ac3899aa1fa78"

console.log(`Embedding ${terms.length} terms locally (multilingual-e5-small, 384 dims)…`)
const { pipeline } = await import("@huggingface/transformers")
const extractor = await pipeline("feature-extraction", HF_MODEL_ID, {
  dtype: "q8",
  revision: HF_MODEL_REVISION,
})

const EMB_BATCH = 32
for (let pos = 0; pos < terms.length; pos += EMB_BATCH) {
  const batch = terms.slice(pos, pos + EMB_BATCH)
  const texts = batch.map((t) => `passage: ${t.term}. ${t.definitions_text}`.slice(0, 1600))
  const out = await extractor(texts, { pooling: "mean", normalize: true })
  const vecs = out.tolist()
  const params = []
  const values = batch.map((t, i) => {
    params.push(t.term, JSON.stringify(vecs[i]))
    return `($${params.length - 1}::text, $${params.length}::vector)`
  }).join(",")
  await sql.query(
    `UPDATE philosophy_terms SET embedding = data.v FROM (VALUES ${values}) AS data(t, v) WHERE philosophy_terms.term = data.t`,
    params,
  )
  process.stdout.write(`\r  embedded ${Math.min(pos + EMB_BATCH, terms.length)}/${terms.length}`)
}
console.log("")

console.log("Creating pgvector HNSW index…")
await sql.query(
  `CREATE INDEX idx_philosophy_terms_embedding ON philosophy_terms USING hnsw (embedding vector_cosine_ops)`
)

const stats = await sql`
  SELECT (SELECT COUNT(*) FROM philosophy_terms) AS terms,
         (SELECT COUNT(*) FROM philosophy_terms WHERE embedding IS NOT NULL) AS embedded,
         (SELECT COUNT(*) FROM philosophy_terms WHERE search IS NOT NULL) AS searchable`
console.log("Done:", stats[0])
