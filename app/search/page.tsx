import type { Metadata } from "next"
import { SearchX } from "lucide-react"

import { DictionaryBadge } from "@/components/dictionary-badge"
import { SearchBox } from "@/components/search-box"
import { TermLink } from "@/components/term-link"
import { getSimilarTerms, MAX_QUERY_LENGTH, search, type SearchGroup } from "@/lib/db"
import { fold } from "@/lib/fold"

export const metadata: Metadata = {
  title: "Arama",
  robots: { index: false, follow: true },
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>
}) {
  const params = await searchParams
  const raw = Array.isArray(params.q) ? params.q[0] : params.q
  const query = (raw ?? "").trim().slice(0, MAX_QUERY_LENGTH)

  if (!query) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
        <h1 className="font-serif text-3xl font-semibold tracking-tight">
          Terim ara
        </h1>
        <div className="mt-6">
          <SearchBox size="lg" autoFocus />
        </div>
      </div>
    )
  }

  const result = await search(query)
  const related = result.relatedHeadword
    ? await getSimilarTerms(fold(result.relatedHeadword), 8)
    : []
  const total = result.exact.length + result.more.length

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <SearchBox size="lg" defaultValue={query} autoFocus />

      <h1 className="mt-8 font-serif text-2xl font-semibold tracking-tight">
        <span className="text-primary">“{query}”</span> için{" "}
        {total > 0 ? `${total} terim` : "sonuç yok"}
      </h1>

      {total === 0 && (
        <div className="mt-8 rounded-2xl border border-dashed border-border bg-card/50 p-8 text-center">
          <SearchX
            aria-hidden
            className="mx-auto size-8 text-muted-foreground"
          />
          <p className="mt-3 text-muted-foreground">
            Aradığınız terim bulunamadı. Yazımı kontrol edin.
          </p>
          {result.suggestions.length > 0 && (
            <div className="mt-4">
              <p className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                Bunu mu demek istediniz?
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {result.suggestions.map((s) => (
                  <TermLink
                    key={s}
                    headword={s}
                    className="rounded-full border border-border bg-card px-3 py-1 text-sm transition-colors hover:border-ring hover:text-primary"
                  />
                ))}
              </div>
            </div>
          )}
          <p className="mt-4 text-xs text-muted-foreground/70">
            Arama tanımlarda da çalışır. Terimin bir bölümünü yazmayı deneyin.
          </p>
        </div>
      )}

      {result.exact.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-xs font-medium tracking-[0.2em] text-muted-foreground uppercase">
            Tam eşleşme
          </h2>
          <ResultList groups={result.exact} />
        </section>
      )}

      {result.more.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-xs font-medium tracking-[0.2em] text-muted-foreground uppercase">
            Diğer sonuçlar
          </h2>
          <ResultList groups={result.more} />
        </section>
      )}

      {related.length > 0 && total > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 text-xs font-medium tracking-[0.2em] text-muted-foreground uppercase">
            Anlamca benzer terimler
          </h2>
          <div className="flex flex-wrap gap-2">
            {related.map((r) => (
              <TermLink
                key={r.headword}
                headword={r.headword}
                className="group inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-sm transition-colors hover:border-ring hover:text-primary"
              >
                {r.headword}
                <DictionaryBadge
                  id={r.dictionary_id}
                  className="border-none bg-transparent p-0 text-[10px] opacity-70 group-hover:opacity-100"
                />
              </TermLink>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

function ResultList({ groups }: { groups: SearchGroup[] }) {
  return (
    <ul className="divide-y divide-border/70">
      {groups.map((g) => (
        <li key={g.headword} className="py-4 first:pt-0">
          <TermLink
            headword={g.headword}
            className="group font-serif text-xl font-semibold tracking-tight hover:text-primary"
          >
            {g.headword}
          </TermLink>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            {g.dictionaries.map((d) => (
              <DictionaryBadge key={d} id={d} />
            ))}
          </div>
          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
            {g.snippet}
          </p>
        </li>
      ))}
    </ul>
  )
}
