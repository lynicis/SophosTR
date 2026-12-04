import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { DictionaryBadge } from "@/components/dictionary-badge"
import { SearchBox } from "@/components/search-box"
import { TermLink } from "@/components/term-link"
import {
  getHeadwordSuggestions,
  getSimilarTerms,
  getTerm,
  type TermEntry,
} from "@/lib/db"
import { ReportButton } from "@/components/report-button"
import { fold } from "@/lib/fold"

type Params = Promise<{ slug: string }>

const LANG_LABELS: Record<string, string> = {
  fr: "Fr.",
  en: "İng.",
  de: "Alm.",
  la: "Lat.",
  el: "Yun.",
  ar: "Ar.",
}
/** Route params arrive URL-encoded; headwords contain spaces, slashes and Turkish letters. */
function decodeSlug(raw: string): string {
  try {
    return decodeURIComponent(raw)
  } catch {
    return raw
  }
}

export async function generateMetadata({
  params,
}: {
  params: Params
}): Promise<Metadata> {
  const { slug } = await params
  const entries = await getTerm(fold(decodeSlug(slug)))
  const first = entries[0]
  if (!first) return { title: "Terim bulunamadı" }
  return {
    title: first.headword,
    description: first.definition.replace(/\s+/g, " ").slice(0, 160),
  }
}

export default async function TermPage({ params }: { params: Params }) {
  const { slug } = await params
  const key = fold(decodeSlug(slug))
  const entries = await getTerm(key)

  if (entries.length === 0) {
    const suggestions = await getHeadwordSuggestions(key)
    if (suggestions.length === 0) notFound()
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6">
        <h1 className="font-serif text-3xl font-semibold tracking-tight">
          <span className="text-primary">“{decodeSlug(slug)}”</span> için terim
          bulunamadı
        </h1>
        <p className="mt-3 text-muted-foreground">Bununla başlayan terimler:</p>
        <ul className="mt-4 flex flex-wrap justify-center gap-2">
          {suggestions.map((s) => (
            <li key={s}>
              <TermLink
                headword={s}
                className="rounded-full border border-border bg-card px-3 py-1 text-sm transition-colors hover:border-ring hover:text-primary"
              />
            </li>
          ))}
        </ul>
      </div>
    )
  }

  const display = entries[0].headword
  const similar = await getSimilarTerms(key, 8)

  // group by dictionary, preserving dictionary id order
  const byDictionary = new Map<string, TermEntry[]>()
  for (const e of entries) {
    const list = byDictionary.get(e.dictionary_id) ?? []
    list.push(e)
    byDictionary.set(e.dictionary_id, list)
  }
  const dictionaryCount = byDictionary.size - Number(byDictionary.has("sophos"))

  return (
    <article className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <div className="mb-8">
        <SearchBox />
      </div>
      <header className="mb-8">
        <h1 className="font-serif text-4xl font-semibold tracking-tight text-primary">
          {display}
        </h1>
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {[...byDictionary.keys()].map((d) => (
            <DictionaryBadge key={d} id={d} />
          ))}
          <span className="ml-1 text-xs text-muted-foreground">
            {entries.length} girdi
            {dictionaryCount > 0 && ` · ${dictionaryCount} sözlük`}
          </span>
        </div>
      </header>

      <div className="space-y-10">
        {[...byDictionary.entries()].map(([dictId, dictEntries]) => (
          <section
            key={dictId}
            className="rounded-2xl border border-border/80 bg-card p-6 shadow-sm sm:p-7"
          >
            <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2 border-b border-border/70 pb-4">
              <h2 className="font-serif text-lg font-semibold tracking-tight">
                {dictEntries[0].dictionary_title}
              </h2>
              <p className="text-xs text-muted-foreground">
                {dictEntries[0].author}
              </p>
            </div>
            <div className="space-y-7">
              {dictEntries.map((entry) => (
                <EntryBlock
                  key={entry.id ?? entry.headword}
                  entry={entry}
                  display={display}
                />
              ))}
            </div>
          </section>
        ))}
      </div>

      {similar.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-4 text-xs font-medium tracking-[0.2em] text-muted-foreground uppercase">
            Anlamca benzer terimler
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {similar.map((s) => (
              <TermLink
                key={s.headword}
                headword={s.headword}
                className="group flex items-center justify-between gap-3 rounded-xl border border-border/80 bg-card px-4 py-3 shadow-sm transition-colors hover:border-ring"
              >
                <span className="font-serif font-semibold tracking-tight group-hover:text-primary">
                  {s.headword}
                </span>
                <DictionaryBadge id={s.dictionary_id} />
              </TermLink>
            ))}
          </div>
        </section>
      )}
    </article>
  )
}

function EntryBlock({ entry, display }: { entry: TermEntry; display: string }) {
  return (
    <div>
      {entry.headword !== display && (
        <h3 className="mb-2 font-serif text-xl font-semibold tracking-tight">
          {entry.headword}
        </h3>
      )}
      <p className="font-serif text-[1.05rem] leading-relaxed whitespace-pre-line">
        {entry.definition}
      </p>

      {entry.example && (
        <p className="mt-3 text-sm text-muted-foreground">
          <span className="text-foreground/60">Örnek: </span>
          {entry.example}
        </p>
      )}

      {(entry.foreign_terms?.length ?? 0) > 0 && (
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
          {entry.foreign_terms!.map((t, i) => (
            <span key={i}>
              <span className="text-foreground/60">
                {LANG_LABELS[t.language] ?? t.language}
              </span>{" "}
              {t.term}
            </span>
          ))}
        </div>
      )}

      {(entry.alternative_terms?.length ?? 0) > 0 && (
        <p className="mt-3 text-sm text-muted-foreground">
          <span className="text-foreground/60">Karşılıklar: </span>
          {entry.alternative_terms!.join(", ")}
        </p>
      )}

      {(entry.cross_references?.length ?? 0) > 0 && (
        <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <span className="text-foreground/60">bkz.</span>
          {entry.cross_references!.map((ref, i) => (
            <TermLink
              key={i}
              headword={ref}
              className="text-primary hover:underline"
            >
              {ref}
            </TermLink>
          ))}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        {entry.page !== null && (
          <span className="text-muted-foreground">s. {entry.page}</span>
        )}
        <ReportButton entry={entry} />
      </div>
    </div>
  )
}
