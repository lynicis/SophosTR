import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { DictionaryBadge } from "@/components/dictionary-badge"
import { SearchBox } from "@/components/search-box"
import { TermLink } from "@/components/term-link"
import {
  getHeadwordSuggestions,
  getSimilarTerms,
  getTerm,
  type TermData,
  type TermDescription,
} from "@/lib/db"
import { ReportButton } from "@/components/report-button"
import { fold } from "@/lib/fold"

type Params = Promise<{ slug: string }>

const LANG_LABELS: Record<string, string> = {
  fr: "Fr.",
  en: "İng.",
  de: "Alm.",
  la: "Lat.",
  grc: "Yun.",
  ar: "Ar.",
  sa: "Skt.",
  zh: "Çin.",
  ja: "Jap.",
  pi: "Pali",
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
  const terms = await getTerm(fold(decodeSlug(slug)))
  const first = terms[0]
  if (!first) return { title: "Terim bulunamadı" }
  return {
    title: first.term,
    description: first.descriptions[0]?.definition.replace(/\s+/g, " ").slice(0, 160),
  }
}

export default async function TermPage({ params }: { params: Params }) {
  const { slug } = await params
  const key = fold(decodeSlug(slug))
  const terms = await getTerm(key)

  if (terms.length === 0) {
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

  const display = terms[0].term
  const similar = await getSimilarTerms(key, 8)
  const entryCount = terms.reduce((n, t) => n + t.descriptions.length, 0)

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
          <DictionaryBadge id="sozluk" />
          <span className="ml-1 text-xs text-muted-foreground">
            {entryCount} girdi
          </span>
        </div>
      </header>

      <div className="space-y-10">
        {terms.map((term) => (
          <TermSection key={term.term} term={term} showTitle={terms.length > 1} />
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

function TermSection({ term, showTitle }: { term: TermData; showTitle: boolean }) {
  const seeAlso = [...term.cross_references, ...term.redirect_targets]
  return (
    <section className="rounded-2xl border border-border/80 bg-card p-6 shadow-sm sm:p-7">
      {showTitle && (
        <h2 className="mb-5 border-b border-border/70 pb-4 font-serif text-lg font-semibold tracking-tight">
          {term.term}
        </h2>
      )}
      <div className="divide-y divide-border/60">
        {term.descriptions.map((d, i) => (
          <EntryBlock
            key={d.record_id ?? i}
            term={term.term}
            description={d}
          />
        ))}
      </div>

      {term.aliases.length > 0 && (
        <p className="mt-6 border-t border-border/70 pt-4 text-sm text-muted-foreground">
          <span className="text-foreground/60">Karşılıklar: </span>
          {term.aliases.join(", ")}
        </p>
      )}

      {seeAlso.length > 0 && (
        <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <span className="text-foreground/60">bkz.</span>
          {seeAlso.map((ref, i) => (
            <TermLink
              key={`${ref}-${i}`}
              headword={ref}
              className="text-primary hover:underline"
            >
              {ref}
            </TermLink>
          ))}
        </p>
      )}
    </section>
  )
}

function EntryBlock({
  term,
  description,
}: {
  term: string
  description: TermDescription
}) {
  return (
    <div className="py-6 first:pt-0 last:pb-0">
      <p className="font-serif text-[1.05rem] leading-relaxed whitespace-pre-line">
        {description.definition}
      </p>

      {description.foreign_terms.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
          {description.foreign_terms.map((t, i) => (
            <span key={i}>
              <span className="text-foreground/60">
                {LANG_LABELS[t.language] ?? t.language}
              </span>{" "}
              {t.term}
            </span>
          ))}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        <ReportButton term={term} recordId={description.record_id} />
      </div>
    </div>
  )
}
