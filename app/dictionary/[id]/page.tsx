import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ChevronLeft, ChevronRight } from "lucide-react"

import { DictionaryBadge, dictionaryLabel } from "@/components/dictionary-badge"
import { SearchBox } from "@/components/search-box"
import { TermLink } from "@/components/term-link"
import { getDictionary, getEntriesByLetter, getLetterCounts } from "@/lib/db"
import { trUpperChar } from "@/lib/fold"
import { dictionaryHref, resolveDictionaryView } from "@/lib/letters"
import { SITE_URL } from "@/lib/site"

type Params = Promise<{ id: string }>

const PER_PAGE = 50

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Params
  searchParams: Promise<{ letter?: string; page?: string }>
}): Promise<Metadata> {
  const { id } = await params
  const dict = await getDictionary(id)
  if (!dict) return { title: "Sözlük bulunamadı" }
  const view = resolveDictionaryView(
    await getLetterCounts(),
    await searchParams,
    PER_PAGE
  )
  const label = dictionaryLabel(dict.id)
  return {
    title: `${label} — alfabetik felsefe terim listesi`,
    description: `Türkçe felsefe sözlüğünden ${dict.count.toLocaleString("tr-TR")} terim: ${trUpperChar(view.active)} harfi alfabetik listesi, kısa tanımlar ve yabancı karşılıklar.`,
    alternates: { canonical: dictionaryHref(id, view.active, view.page) },
  }
}

export default async function DictionaryPage({
  params,
  searchParams,
}: {
  params: Params
  searchParams: Promise<{ letter?: string; page?: string }>
}) {
  const { id } = await params
  const dict = await getDictionary(id)
  if (!dict) notFound()

  const sp = await searchParams
  const { tabs, active, page, totalPages } = resolveDictionaryView(
    await getLetterCounts(),
    sp,
    PER_PAGE
  )
  // Match both case variants of the letter in the stored headword.
  const chars = active ? [active, trUpperChar(active)] : []

  const { rows } =
    chars.length > 0
      ? await getEntriesByLetter(chars, page, PER_PAGE)
      : { rows: [] }

  const description = `Türkçe felsefe sözlüğünden ${dict.count.toLocaleString("tr-TR")} terim: ${trUpperChar(active)} harfi alfabetik listesi, kısa tanımlar ve yabancı karşılıklar.`
  const canonicalPath = dictionaryHref(id, active, page)
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: `${dictionaryLabel(dict.id)} — ${trUpperChar(active)} harfi`,
    description,
    url: `${SITE_URL}${canonicalPath}`,
    isPartOf: { "@type": "WebSite", name: "Sophos", url: SITE_URL },
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <div className="mb-8">
        <SearchBox />
      </div>
      <header className="mb-8">
        <div className="flex flex-wrap items-center gap-2">
          <DictionaryBadge id={dict.id} />
          <span className="text-xs text-muted-foreground">
            {dict.count.toLocaleString("tr-TR")} girdi
          </span>
        </div>
        <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight">
          {dictionaryLabel(dict.id)}
        </h1>
      </header>

      <nav aria-label="Alfabe" className="mb-6 flex flex-wrap gap-1">
        {tabs.map((t) => (
          <Link
            key={t}
            href={dictionaryHref(id, t)}
            aria-current={t === active ? "page" : undefined}
            className={
              "flex size-8 items-center justify-center rounded-lg border text-sm font-medium transition-colors " +
              (t === active
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground hover:border-ring hover:text-foreground")
            }
          >
            {trUpperChar(t)}
          </Link>
        ))}
      </nav>
      <h2 className="mb-3 text-xs font-medium tracking-[0.2em] text-muted-foreground uppercase">
        {trUpperChar(active)} ile başlayan terimler
      </h2>

      <ul className="divide-y divide-border/70">
        {rows.map((r) => (
          <li key={r.id} className="py-3.5">
            <TermLink
              headword={r.headword}
              className="group font-serif text-lg font-semibold tracking-tight hover:text-primary"
            >
              {r.headword}
            </TermLink>
            <p className="mt-1 line-clamp-1 text-sm text-muted-foreground">
              {r.snippet}
            </p>
          </li>
        ))}
      </ul>

      {totalPages > 1 && (
        <nav
          aria-label="Sayfalar"
          className="mt-8 flex items-center justify-center gap-2"
        >
          {page > 1 ? (
            <Link
              href={dictionaryHref(id, active, page - 1)}
              aria-label="Önceki sayfa"
              className="flex size-9 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition-colors hover:text-foreground"
            >
              <ChevronLeft className="size-4" />
            </Link>
          ) : (
            <span className="flex size-9 items-center justify-center rounded-lg text-muted-foreground/30">
              <ChevronLeft className="size-4" />
            </span>
          )}
          <span className="px-2 text-sm text-muted-foreground">
            {page} / {totalPages}
          </span>
          {page < totalPages ? (
            <Link
              href={dictionaryHref(id, active, page + 1)}
              aria-label="Sonraki sayfa"
              className="flex size-9 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition-colors hover:text-foreground"
            >
              <ChevronRight className="size-4" />
            </Link>
          ) : (
            <span className="flex size-9 items-center justify-center rounded-lg text-muted-foreground/30">
              <ChevronRight className="size-4" />
            </span>
          )}
        </nav>
      )}
    </div>
    </>
  )
}
