// Data layer: Neon Postgres client + all queries for the dictionary site.

import { neon, type NeonQueryFunction } from "@neondatabase/serverless"

import { escapeLike, fold } from "@/lib/fold"

let client: NeonQueryFunction<false, false> | null = null

function db() {
  if (!client) {
    const url = process.env.DATABASE_URL
    if (!url) throw new Error("DATABASE_URL is not set")
    client = neon(url)
  }
  return client
}

export type Dictionary = {
  id: string
  title: string
  author: string | null
}

type EntryRow = {
  dictionary_id: string
  headword: string
  snippet: string
}

export type TermEntry = {
  id: number | null
  dictionary_id: string
  dictionary_title: string
  author: string | null
  headword: string
  definition: string
  page: number | null
  pages: number[] | null
  alternative_terms: string[] | null
  foreign_terms: { language: string; term: string }[] | null
  cross_references: string[] | null
  example: string | null
}

export type SearchGroup = {
  headword: string
  key: string
  dictionaries: string[]
  snippet: string
}

const SNIPPET = `left(regexp_replace(e.definition, '[\\n\\r\\t]+', ' ', 'g'), 200)`

// shortcut: the combining marks in this corpus are in U+0300–036F; extend if a new export uses other marks.
const conceptKey = (column: string) =>
  `btrim(regexp_replace(regexp_replace(translate(lower(normalize(${column}, NFD)), 'ı*_\`#', 'i'),
    U&'[\\0300-\\036f]', '', 'g'), '[[:space:]]+', ' ', 'g'))`

const CONCEPT_FORMS = `concept_forms AS (
  SELECT c.term, ${conceptKey("f.form")} AS key
  FROM public.anonymous_concepts c
  CROSS JOIN LATERAL (
    SELECT c.term AS form
    UNION ALL
    SELECT jsonb_array_elements_text(c.aliases)
  ) f
)`

const SEARCH_ENTRIES = `WITH ${CONCEPT_FORMS}, search_entries AS (
  SELECT id, dictionary_id, headword, headword_normalized, definition, search, sort_order
  FROM entries
  UNION ALL
  SELECT NULL::int, 'sophos', c.term, f.key, c.definition,
    setweight(to_tsvector('simple', f.key), 'A') ||
    setweight(to_tsvector('simple', ${conceptKey("c.definition")}), 'B'), 0
  FROM concept_forms f JOIN public.anonymous_concepts c USING (term)
)`

export async function getDictionaries(): Promise<
  (Dictionary & { count: number })[]
> {
  const rows = await db()`
    SELECT d.id, d.title, d.author, COUNT(e.id)::int AS count
    FROM dictionaries d LEFT JOIN entries e ON e.dictionary_id = d.id
    GROUP BY d.id, d.title, d.author
    ORDER BY d.id`
  return rows as (Dictionary & { count: number })[]
}

export async function getDictionary(
  id: string
): Promise<(Dictionary & { count: number }) | null> {
  const rows = await db()`
    SELECT d.id, d.title, d.author, COUNT(e.id)::int AS count
    FROM dictionaries d LEFT JOIN entries e ON e.dictionary_id = d.id
    WHERE d.id = ${id}
    GROUP BY d.id, d.title, d.author`
  return (rows[0] as Dictionary & { count: number }) ?? null
}

export async function getStats() {
  const rows = await db()`
    SELECT (SELECT COUNT(*)::int FROM entries) AS entries,
           (SELECT COUNT(DISTINCT headword_normalized)::int FROM entries) AS terms,
           (SELECT COALESCE(SUM(jsonb_array_length(foreign_terms)), 0)::int FROM entries) AS foreign_terms,
           (SELECT COUNT(DISTINCT dictionary_id)::int FROM entries) AS dictionaries`
  return rows[0] as {
    entries: number
    terms: number
    foreign_terms: number
    dictionaries: number
  }
}

/** Deterministic daily pick: seeded by the UTC date, longer definitions preferred. */
export async function getWordOfDay(): Promise<{
  headword: string
  definition: string
  dictionary_title: string
} | null> {
  const day = new Date().toISOString().slice(0, 10)
  const rows = await db()`
    SELECT e.headword, left(regexp_replace(e.definition, '[\\n\\r\\t]+', ' ', 'g'), 600) AS definition, d.title AS dictionary_title
    FROM entries e JOIN dictionaries d ON d.id = e.dictionary_id
    WHERE length(e.definition) > 300
    ORDER BY md5(${day} || e.id::text)
    LIMIT 1`
  return (
    (rows[0] as {
      headword: string
      definition: string
      dictionary_title: string
    } | null) ?? null
  )
}

function toGroups(rows: EntryRow[], seen: Set<string>): SearchGroup[] {
  const groups = new Map<string, SearchGroup>()
  for (const row of rows) {
    const key = fold(row.headword)
    if (seen.has(key)) continue
    const g = groups.get(key) ?? {
      headword: row.headword,
      key,
      dictionaries: [],
      snippet: row.snippet + (row.snippet.length >= 200 ? "…" : ""),
    }
    if (!g.dictionaries.includes(row.dictionary_id))
      g.dictionaries.push(row.dictionary_id)
    groups.set(key, g)
  }
  return [...groups.values()]
}

export type SearchResult = {
  key: string
  exact: SearchGroup[]
  more: SearchGroup[]
  suggestions: string[]
  relatedHeadword: string | null
}

export async function search(query: string, limit = 30): Promise<SearchResult> {
  const key = fold(query)
  const empty: SearchResult = {
    key,
    exact: [],
    more: [],
    suggestions: [],
    relatedHeadword: null,
  }
  if (!key || !/[a-z0-9]/.test(key)) return empty
  const sql = db()

  const exactRows = (await sql`
    ${sql.unsafe(SEARCH_ENTRIES)}
    SELECT e.dictionary_id, e.headword, ${sql.unsafe(SNIPPET)} AS snippet
    FROM search_entries e
    WHERE e.headword_normalized = ${key}
    ORDER BY e.dictionary_id, e.sort_order, e.id
    LIMIT ${limit}`) as EntryRow[]
  const exact = toGroups(exactRows, new Set())

  const like = escapeLike(key) + "%"
  const prefixRows = (await sql`
    ${sql.unsafe(SEARCH_ENTRIES)}
    SELECT e.dictionary_id, e.headword, ${sql.unsafe(SNIPPET)} AS snippet
    FROM search_entries e
    WHERE e.headword_normalized LIKE ${like} ESCAPE '\\' AND e.headword_normalized <> ${key}
    ORDER BY length(e.headword_normalized), e.headword_normalized, e.dictionary_id
    LIMIT ${limit}`) as EntryRow[]

  const terms = key
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
  const tsquery = terms.map((t) => t + ":*").join(" & ")
  const more = toGroups(prefixRows, new Set(exact.map((g) => g.key)))

  if (tsquery) {
    const ftsRows = (await sql`
      ${sql.unsafe(SEARCH_ENTRIES)}
      SELECT e.dictionary_id, e.headword, ${sql.unsafe(SNIPPET)} AS snippet
      FROM search_entries e
      WHERE e.search @@ to_tsquery('simple', ${tsquery})
        AND e.headword_normalized NOT LIKE ${like} ESCAPE '\\'
      ORDER BY ts_rank(e.search, to_tsquery('simple', ${tsquery})) DESC, e.dictionary_id
      LIMIT ${limit}`) as EntryRow[]
    more.push(
      ...toGroups(
        ftsRows,
        new Set([
          ...exact.map((g) => g.key),
          ...more.map((g) => g.key),
        ])
      )
    )
  }

  let suggestions: string[] = []
  if (exact.length === 0 && more.length === 0 && key.length >= 3) {
    const rows = (await sql`
      ${sql.unsafe(SEARCH_ENTRIES)}
      SELECT DISTINCT ON (e.headword) e.headword
      FROM search_entries e
      WHERE e.headword_normalized % ${key} AND e.headword_normalized <> ${key}
      ORDER BY e.headword, similarity(e.headword_normalized, ${key}) DESC
      LIMIT 8`) as { headword: string }[]
    suggestions = rows.map((r) => r.headword)
  }

  return {
    key,
    exact,
    more,
    suggestions,
    relatedHeadword: exact[0]?.headword ?? more[0]?.headword ?? null,
  }
}

export type Suggestion = { headword: string; dictionaries: string[] }

/** Typeahead recommendations: word-start prefix matches, trigram fallback for typos. */
export async function getSuggestions(
  query: string,
  limit = 8
): Promise<Suggestion[]> {
  const key = fold(query)
  if (key.length < 2 || !/[a-z0-9]/.test(key)) return []
  const sql = db()
  const like = escapeLike(key) + "%"

  const prefixRows = (await sql`
    ${sql.unsafe(SEARCH_ENTRIES)}
    SELECT e.headword, e.dictionary_id
    FROM search_entries e
    WHERE e.headword_normalized LIKE ${like} ESCAPE '\\'
       OR e.headword_normalized LIKE ${"% " + like} ESCAPE '\\'
    ORDER BY (e.headword_normalized = ${key}) DESC, length(e.headword_normalized), e.headword_normalized, e.dictionary_id
    LIMIT 48`) as EntryRow[]

  let rows = prefixRows
  if (rows.length === 0 && key.length >= 3) {
    rows = (await sql`
      ${sql.unsafe(SEARCH_ENTRIES)}
      SELECT e.headword, e.dictionary_id
      FROM search_entries e
      WHERE e.headword_normalized % ${key} AND e.headword_normalized <> ${key}
      ORDER BY similarity(e.headword_normalized, ${key}) DESC, e.dictionary_id
      LIMIT 24`) as EntryRow[]
  }

  const groups = new Map<string, Suggestion>()
  for (const row of rows) {
    const groupKey = fold(row.headword)
    const g = groups.get(groupKey) ?? {
      headword: row.headword,
      dictionaries: [],
    }
    if (!g.dictionaries.includes(row.dictionary_id))
      g.dictionaries.push(row.dictionary_id)
    groups.set(groupKey, g)
    if (groups.size >= limit) break
  }
  return [...groups.values()]
}

/** pgvector: nearest distinct terms to the given term's anchor entry. */
export async function getSimilarTerms(
  headwordNorm: string,
  limit = 8
): Promise<{ headword: string; dictionary_id: string }[]> {
  const rows = await db()`
    SELECT headword, dictionary_id FROM (
      SELECT DISTINCT ON (e.headword_normalized) e.headword, e.dictionary_id,
             e.embedding <=> (SELECT embedding FROM entries
                              WHERE headword_normalized = ${headwordNorm} AND embedding IS NOT NULL
                              ORDER BY dictionary_id, sort_order LIMIT 1) AS distance
      FROM entries e
      WHERE e.embedding IS NOT NULL AND e.headword_normalized <> ${headwordNorm}
      ORDER BY e.headword_normalized, distance
    ) t
    WHERE distance < 0.55
    ORDER BY distance
    LIMIT ${limit}`
  return rows as { headword: string; dictionary_id: string }[]
}

export async function getTerm(headwordNorm: string): Promise<TermEntry[]> {
  const sql = db()
  const rows = await sql`
    WITH ${sql.unsafe(CONCEPT_FORMS)}
    SELECT e.id, e.dictionary_id, d.title AS dictionary_title, d.author, e.headword, e.definition, e.page,
           e.pages, e.alternative_terms, e.foreign_terms, e.cross_references, NULL::text AS example, e.sort_order
    FROM entries e JOIN dictionaries d ON d.id = e.dictionary_id
    WHERE e.headword_normalized = ${headwordNorm}
    UNION ALL
    SELECT NULL, 'sophos', 'Sentez tanım', NULL, c.term, c.definition, NULL,
           NULL, c.aliases, NULL, NULL, c.example, 0
    FROM public.anonymous_concepts c
    WHERE EXISTS (SELECT 1 FROM concept_forms f WHERE f.term = c.term AND f.key = ${headwordNorm})
    ORDER BY dictionary_id, sort_order, id`
  return rows as TermEntry[]
}

/** Headwords starting with the key — fallback suggestions for unknown term slugs. */
export async function getHeadwordSuggestions(
  headwordNorm: string,
  limit = 12
): Promise<string[]> {
  if (!headwordNorm) return []
  const like = escapeLike(headwordNorm) + "%"
  const sql = db()
  const rows = await sql`
    ${sql.unsafe(SEARCH_ENTRIES)}
    SELECT DISTINCT ON (e.headword) e.headword
    FROM search_entries e
    WHERE e.headword_normalized LIKE ${like} ESCAPE '\\'
    ORDER BY e.headword, e.dictionary_id
    LIMIT ${limit}`
  return (rows as { headword: string }[]).map((r) => r.headword)
}

export async function getLetterCounts(
  dictionaryId: string
): Promise<{ c: string; n: number }[]> {
  const rows = await db()`
    SELECT substr(headword, 1, 1) AS c, COUNT(*)::int AS n
    FROM entries
    WHERE dictionary_id = ${dictionaryId}
    GROUP BY 1`
  return rows as { c: string; n: number }[]
}

export async function getEntriesByLetter(
  dictionaryId: string,
  chars: string[],
  page: number,
  perPage: number
): Promise<{
  total: number
  rows: { id: number; headword: string; snippet: string }[]
}> {
  const sql = db()
  const [{ count }] = (await sql`
    SELECT COUNT(*)::int AS count FROM entries
    WHERE dictionary_id = ${dictionaryId} AND substr(headword, 1, 1) = ANY(${chars})`) as {
    count: number
  }[]
  const rows = (await sql`
    SELECT e.id, e.headword, ${sql.unsafe(SNIPPET)} AS snippet
    FROM entries e
    WHERE e.dictionary_id = ${dictionaryId} AND substr(e.headword, 1, 1) = ANY(${chars})
    ORDER BY e.sort_order, e.id
    LIMIT ${perPage} OFFSET ${(page - 1) * perPage}`) as {
    id: number
    headword: string
    snippet: string
  }[]
  return { total: count, rows }
}
