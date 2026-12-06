// Data layer: Neon Postgres client + all queries for the dictionary site.
// Content source: public.philosophy_terms (normalized, deduplicated corpus).

import { cache } from "react"
import { neon, type NeonQueryFunction } from "@neondatabase/serverless"

import { escapeLike, fold } from "@/lib/fold"

export const MAX_QUERY_LENGTH = 120
const MAX_SEARCH_TOKENS = 8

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
}

type EntryRow = {
  dictionary_id: string
  headword: string
  snippet: string
}

export type TermDescription = {
  record_id: string | null
  definition: string
  foreign_terms: { language: string; term: string }[]
}

export type TermData = {
  term: string
  descriptions: TermDescription[]
  aliases: string[]
  cross_references: string[]
  redirect_targets: string[]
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

// Searchable forms of a term: the term itself plus each alias's .term.
const TERM_FORMS = `term_forms AS (
  SELECT p.term, f.key
  FROM philosophy_terms p
  CROSS JOIN LATERAL (
    SELECT ${conceptKey("p.term")} AS key
    UNION ALL
    SELECT ${conceptKey("a.value->>'term'")} FROM jsonb_array_elements(p.aliases) AS a(value)
  ) f
)`

const SEARCH_ENTRIES = `WITH ${TERM_FORMS}, search_entries AS (
  SELECT 'sozluk'::text AS dictionary_id, p.term AS headword, f.key AS headword_normalized,
         p.definitions_text AS definition, p.search, p.sort_order
  FROM term_forms f JOIN philosophy_terms p USING (term)
)`

export async function getDictionaries(): Promise<
  (Dictionary & { count: number })[]
> {
  const rows = await db()`SELECT 'sozluk' AS id, COUNT(*)::int AS count FROM philosophy_terms`
  return rows as (Dictionary & { count: number })[]
}

export async function getDictionary(
  id: string
): Promise<(Dictionary & { count: number }) | null> {
  if (id !== "sozluk") return null
  return (await getDictionaries())[0] ?? null
}

export async function getStats() {
  const rows = await db()`
    SELECT (SELECT COUNT(*)::int FROM philosophy_terms p CROSS JOIN LATERAL jsonb_array_elements(p.descriptions)) AS entries,
           (SELECT COUNT(*)::int FROM philosophy_terms) AS terms,
           (SELECT COALESCE(SUM(jsonb_array_length(value)), 0)::int
              FROM philosophy_terms p CROSS JOIN LATERAL jsonb_each(p.in_other_langs)) AS foreign_terms`
  return rows[0] as {
    entries: number
    terms: number
    foreign_terms: number
  }
}

/** Deterministic daily pick: seeded by the UTC date, longer definitions preferred. */
export async function getWordOfDay(): Promise<{
  headword: string
  definition: string
} | null> {
  const day = new Date().toISOString().slice(0, 10)
  const rows = await db()`
    SELECT term AS headword, left(regexp_replace(definitions_text, '[\\n\\r\\t]+', ' ', 'g'), 600) AS definition
    FROM philosophy_terms
    WHERE length(definitions_text) > 300
    ORDER BY md5(${day} || term)
    LIMIT 1`
  return (
    (rows[0] as {
      headword: string
      definition: string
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
  const key = fold(query.slice(0, MAX_QUERY_LENGTH))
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
    ORDER BY e.sort_order, e.headword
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
    .slice(0, MAX_SEARCH_TOKENS)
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
  const key = fold(query.slice(0, MAX_QUERY_LENGTH))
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

/** pgvector: nearest distinct terms to the given term key's embedding. */
export async function getSimilarTerms(
  headwordNorm: string,
  limit = 8
): Promise<{ headword: string; dictionary_id: string }[]> {
  const sql = db()
  const rows = await db()`
    WITH ${sql.unsafe(TERM_FORMS)}
    SELECT headword, dictionary_id FROM (
      SELECT DISTINCT ON (${sql.unsafe(conceptKey("p.term"))}) p.term AS headword, 'sozluk'::text AS dictionary_id,
             p.embedding <=> (SELECT p2.embedding FROM philosophy_terms p2
                              JOIN term_forms f ON f.term = p2.term
                              WHERE f.key = ${headwordNorm} AND p2.embedding IS NOT NULL
                              ORDER BY p2.sort_order LIMIT 1) AS distance
      FROM philosophy_terms p
      WHERE p.embedding IS NOT NULL AND ${sql.unsafe(conceptKey("p.term"))} <> ${headwordNorm}
      ORDER BY ${sql.unsafe(conceptKey("p.term"))}, distance
    ) t
    WHERE distance < 0.55
    ORDER BY distance
    LIMIT ${limit}`
  return rows as { headword: string; dictionary_id: string }[]
}

type TermRow = {
  term: string
  descriptions: { description: string; record_id: string | null; in_other_langs: Record<string, string[]> | null }[]
  aliases: { term: string }[]
  cross_references: { term: string }[]
  redirect_targets: string[]
}

/** All terms whose folded term or alias matches the key — directly or with
 *  spaces dashed, i.e. termSlug(headword) — with their descriptions. */
export const getTerm = cache(async function getTerm(
  headwordNorm: string
): Promise<TermData[]> {
  const bounded = headwordNorm.slice(0, MAX_QUERY_LENGTH)
  if (!bounded) return []
  const sql = db()
  const rows = (await sql`
    WITH ${sql.unsafe(TERM_FORMS)}
    SELECT DISTINCT p.term, p.descriptions, p.aliases, p.cross_references, p.redirect_targets
    FROM philosophy_terms p
    JOIN term_forms f ON f.term = p.term
    WHERE f.key = ${bounded} OR replace(f.key, ' ', '-') = ${bounded}
    ORDER BY p.term`) as TermRow[]
  return rows.map((r) => ({
    term: r.term,
    descriptions: r.descriptions.map((d) => ({
      record_id: d.record_id ?? null,
      definition: d.description,
      foreign_terms: Object.entries(d.in_other_langs ?? {}).flatMap(([language, terms]) =>
        terms.map((t) => ({ language, term: t }))
      ),
    })),
    aliases: r.aliases.map((a) => a.term),
    cross_references: r.cross_references.map((c) => c.term),
    redirect_targets: r.redirect_targets,
  }))
})

/** Headwords starting with the key — fallback suggestions for unknown term slugs. */
export async function getHeadwordSuggestions(
  headwordNorm: string,
  limit = 12
): Promise<string[]> {
  const bounded = headwordNorm.slice(0, MAX_QUERY_LENGTH)
  if (!bounded) return []
  const like = escapeLike(bounded) + "%"
  const sql = db()
  const rows = (await sql`
    ${sql.unsafe(SEARCH_ENTRIES)}
    SELECT DISTINCT ON (e.headword) e.headword
    FROM search_entries e
    WHERE e.headword_normalized LIKE ${like} ESCAPE '\\'
    ORDER BY e.headword, e.dictionary_id
    LIMIT ${limit}`) as { headword: string }[]
  return rows.map((r) => r.headword)
}

export const getLetterCounts = cache(async function getLetterCounts(): Promise<
  { c: string; n: number }[]
> {
  const rows = await db()`
    SELECT substr(term, 1, 1) AS c, COUNT(*)::int AS n
    FROM philosophy_terms
    GROUP BY 1`
  return rows as { c: string; n: number }[]
})

export async function getEntriesByLetter(
  chars: string[],
  page: number,
  perPage: number
): Promise<{
  total: number
  rows: { id: string; headword: string; snippet: string }[]
}> {
  const sql = db()
  const [{ count }] = (await sql`
    SELECT COUNT(*)::int AS count FROM philosophy_terms
    WHERE substr(term, 1, 1) = ANY(${chars})`) as {
    count: number
  }[]
  const rows = (await sql`
    SELECT e.term AS id, e.term AS headword, ${sql.unsafe(SNIPPET)} AS snippet
    FROM (SELECT term, sort_order, definitions_text AS definition FROM philosophy_terms) e
    WHERE substr(e.term, 1, 1) = ANY(${chars})
    ORDER BY e.sort_order
    LIMIT ${perPage} OFFSET ${(page - 1) * perPage}`) as {
    id: string
    headword: string
    snippet: string
  }[]
  return { total: count, rows }
}

/** Which of these headwords (or aliases) resolve to a term page, keyed by `fold()`. */
export async function resolveHeadwords(names: string[]): Promise<Set<string>> {
  const keys = [...new Set(names.map((n) => fold(n)).filter(Boolean))]
  if (keys.length === 0) return new Set()
  const sql = db()
  const rows = (await sql`
    WITH ${sql.unsafe(TERM_FORMS)}
    SELECT DISTINCT f.key FROM term_forms f
    WHERE f.key = ANY(${keys}) OR replace(f.key, ' ', '-') = ANY(${keys})`) as {
    key: string
  }[]
  return new Set(rows.map((r) => r.key))
}

/** Sitemap headwords: entries with a definition; redirect-only stubs are 308s. */
export async function getSitemapTerms(): Promise<string[]> {
  const rows = (await db()`
    SELECT term FROM philosophy_terms
    WHERE jsonb_array_length(coalesce(descriptions, '[]')) > 0
    ORDER BY sort_order`) as { term: string }[]
  return rows.map((r) => r.term)
}
