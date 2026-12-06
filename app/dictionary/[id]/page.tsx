import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ChevronLeft, ChevronRight } from "lucide-react"

import { DictionaryBadge, dictionaryLabel } from "@/components/dictionary-badge"
import { SearchBox } from "@/components/search-box"
import { TermLink } from "@/components/term-link"
import { getDictionary, getEntriesByLetter, getLetterCounts } from "@/lib/db"
import { firstLetterTab, TURKISH_ALPHABET, trUpperChar } from "@/lib/fold"

type Params = Promise<{ id: string }>

const PER_PAGE = 50

export async function generateMetadata({
  params,
}: {
  params: Params
}): Promise<Metadata> {
  const { id } = await params
  const dict = await getDictionary(id)
  if (!dict) return { title: "Sözlük bulunamadı" }
  return {
    title: `${dictionaryLabel(dict.id)} — alfabetik felsefe terim listesi`,
    description: `Kaynak sözlükten derlenen ${dict.count.toLocaleString("tr-TR")} felsefe terimi; tanımlar için terim sayfalarına gidin.`,
    alternates: { canonical: `/dictionary/${id}` },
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
  const letterCounts = await getLetterCounts()

  // data-driven letter tabs: Turkish alphabet order, extras appended
  const counts = new Map<string, number>()
  for (const { c, n } of letterCounts) {
    const tab = firstLetterTab(c)
    counts.set(tab, (counts.get(tab) ?? 0) + n)
  }
  const tabs = [...counts.keys()].sort((a, b) => {
    const ia = TURKISH_ALPHABET.indexOf(a)
    const ib = TURKISH_ALPHABET.indexOf(b)
    if (ia === -1 && ib === -1) return a.localeCompare(b, "tr")
    if (ia === -1) return 1
    if (ib === -1) return -1
    return ia - ib
  })

  const active = sp.letter && counts.has(sp.letter) ? sp.letter : (tabs[0] ?? "")
  // match both case variants of the letter in the stored headword
  const chars = active ? [active, trUpperChar(active)] : []
  const totalPages = Math.max(
    1,
    Math.ceil((counts.get(active) ?? 0) / PER_PAGE)
  )
  const rawPage = Number(sp.page)
  const parsedPage = Number.isFinite(rawPage) ? Math.trunc(rawPage) : 1
  const page = Math.min(Math.max(1, parsedPage), totalPages)

  const { rows } =
    chars.length > 0
      ? await getEntriesByLetter(chars, page, PER_PAGE)
      : { rows: [] }

  return (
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
            href={`/dictionary/${id}?letter=${encodeURIComponent(t)}`}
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
              href={`/dictionary/${id}?letter=${encodeURIComponent(active)}&page=${page - 1}`}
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
              href={`/dictionary/${id}?letter=${encodeURIComponent(active)}&page=${page + 1}`}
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
  )
}
