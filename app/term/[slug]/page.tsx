import type { Metadata } from "next"
import Link from "next/link"
import { notFound, permanentRedirect, redirect } from "next/navigation"

import { DictionaryBadge } from "@/components/dictionary-badge"
import { SearchBox } from "@/components/search-box"
import { TermLink } from "@/components/term-link"
import {
  getHeadwordSuggestions,
  getSimilarTerms,
  getTerm,
  MAX_QUERY_LENGTH,
  resolveHeadwords,
  type TermData,
  type TermDescription,
} from "@/lib/db"
import { ReportButton } from "@/components/report-button"
import { fold } from "@/lib/fold"
import { termSlug } from "@/lib/slug"
import { SITE_URL } from "@/lib/site"

export const dynamic = "force-static"
export const revalidate = 3600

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
    return decodeURIComponent(raw).slice(0, MAX_QUERY_LENGTH)
  } catch {
    return raw.slice(0, MAX_QUERY_LENGTH)
  }
}

function summarize(text: string, max = 160): string {
  const flat = text.replace(/\s+/g, " ").trim()
  if (flat.length <= max) return flat
  const shortened = flat.slice(0, max)
  const boundary = shortened.lastIndexOf(" ")
  return `${shortened.slice(0, boundary > 0 ? boundary : max)}…`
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
  const hasDefinition = terms.some((term) => term.descriptions.length > 0)
  const canonical = `/term/${encodeURIComponent(termSlug(first.term))}`
  if (!hasDefinition) {
    return {
      title: first.term,
      robots: { index: false, follow: true },
      alternates: { canonical },
    }
  }
  const description = summarize(first.descriptions[0]?.definition ?? "")
  return {
    title: `${first.term} nedir? Felsefede anlamı ve tanımı`,
    description,
    alternates: { canonical },
    openGraph: {
      title: first.term,
      description,
      url: canonical,
      type: "article",
      images: [
        {
          url: "/og-image.png",
          alt: "Sophos baykuş logosu, Sophos yazısı ve Türkçe Felsefe Terimleri Sözlüğü etiketi taşıyan paylaşım kartı",
        },
      ],
    },
  }
}

export default async function TermPage({ params }: { params: Params }) {
  const { slug } = await params
  const decoded = decodeSlug(slug)
  const key = fold(decoded)
  const terms = await getTerm(key)

  if (terms.length === 0) {
    // slugs dash spaces, so try both separators before giving up
    let suggestions = await getHeadwordSuggestions(
      fold(decoded.replace(/-/g, " "))
    )
    if (suggestions.length === 0)
      suggestions = await getHeadwordSuggestions(key)
    if (suggestions.length === 0) notFound()
    // near-miss slugs redirect to search (it renders the same suggestions) instead of
    // returning 200 "not found" pages that search engines index as soft-404s
    redirect(`/search?q=${encodeURIComponent(decoded)}`)
  }

  if (!terms.some((term) => term.descriptions.length > 0)) {
    const target = terms.flatMap((term) => term.redirect_targets)[0]
    if (target && fold(target) !== key) {
      const targetTerms = await getTerm(fold(target))
      const canonicalTarget = targetTerms.find(
        (term) => term.descriptions.length > 0
      )
      if (canonicalTarget) {
        permanentRedirect(
          `/term/${encodeURIComponent(termSlug(canonicalTarget.term))}`
        )
      }
    }
  }

  const display = terms[0].term
  const similar = await getSimilarTerms(fold(display), 8)
  const entryCount = terms.reduce((n, t) => n + t.descriptions.length, 0)
  const seeAlso = terms.flatMap((term) => [
    ...term.cross_references,
    ...term.redirect_targets,
  ])
  const resolvedRefs = await resolveHeadwords(seeAlso)
  const alternateNames = [
    ...new Set([
      ...terms.flatMap((term) => term.aliases),
      ...terms.flatMap((term) =>
        term.descriptions.flatMap((description) =>
          description.foreign_terms.map((foreign) => foreign.term)
        )
      ),
    ]),
  ].filter((name) => name !== display)
  const canonical = `${SITE_URL}/term/${encodeURIComponent(termSlug(display))}`
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "DefinedTerm",
    name: display,
    ...(alternateNames.length > 0 ? { alternateName: alternateNames } : {}),
    description: terms
      .find((term) => term.descriptions.length > 0)
      ?.descriptions[0]?.definition.replace(/\s+/g, " "),
    url: canonical,
    inDefinedTermSet: {
      "@type": "DefinedTermSet",
      name: "Sophos Felsefe Sözlüğü",
      url: `${SITE_URL}/`,
    },
  }
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Ana sayfa", item: SITE_URL },
      {
        "@type": "ListItem",
        position: 2,
        name: "Sözlük",
        item: `${SITE_URL}/dictionary/sozluk`,
      },
      { "@type": "ListItem", position: 3, name: display, item: canonical },
    ],
  }

  return (
    <article className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <div className="mb-8">
        <SearchBox />
      </div>
      <nav
        aria-label="Breadcrumb"
        className="mb-6 text-xs text-muted-foreground"
      >
        <Link href="/" className="hover:text-foreground">
          Ana sayfa
        </Link>{" "}
        /{" "}
        <Link href="/dictionary/sozluk" className="hover:text-foreground">
          Sözlük
        </Link>{" "}
        / <span>{display}</span>
      </nav>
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
          <TermSection
            key={term.term}
            term={term}
            showTitle={terms.length > 1}
            resolvedRefs={resolvedRefs}
          />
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

function TermSection({
  term,
  showTitle,
  resolvedRefs,
}: {
  term: TermData
  showTitle: boolean
  resolvedRefs: Set<string>
}) {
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
          <EntryBlock key={d.record_id ?? i} term={term.term} description={d} />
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
          {seeAlso.map((ref, i) =>
            resolvedRefs.has(fold(ref)) ? (
            <TermLink
              key={`${ref}-${i}`}
              headword={ref}
              className="text-primary hover:underline"
            >
              {ref}
            </TermLink>
            ) : (
              <span key={`${ref}-${i}`}>{ref}</span>
            )
          )}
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
