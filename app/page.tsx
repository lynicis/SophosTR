import Image from "next/image"
import Link from "next/link"
import { ArrowRight, BookOpen } from "lucide-react"

import { DictionaryBadge } from "@/components/dictionary-badge"
import { SearchBox } from "@/components/search-box"
import { TermLink } from "@/components/term-link"
import { getDictionaries, getStats, getWordOfDay } from "@/lib/db"

export const revalidate = 3600

const tr = (n: number) => n.toLocaleString("tr-TR")

export default async function HomePage() {
  const [dictionaries, stats, wordOfDay] = await Promise.all([
    getDictionaries(),
    getStats(),
    getWordOfDay(),
  ])

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6">
      {/* Hero */}
      <section className="pt-16 pb-12 text-center sm:pt-24">
        <Image
          src="/icon.svg"
          alt=""
          width={64}
          height={64}
          unoptimized
          loading="eager"
          className="mx-auto mb-4"
        />
        <p className="mb-3 text-xs font-medium tracking-[0.25em] text-primary uppercase">
          Sophos
        </p>
        <h1 className="font-serif text-4xl leading-tight font-semibold tracking-tight text-balance sm:text-5xl">
          Felsefe terimlerini tek aramada bulun
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-pretty text-muted-foreground">
          Dört Türkçe felsefe sözlüğünden {tr(stats.entries)} girdi. Arama,
          eşleşen terimleri kısa tanımlarıyla listeler; sözlüklerdeki tanımları
          yan yana görmek için terim sayfasına gidin.
        </p>
        <div className="mx-auto mt-8 max-w-xl">
          <SearchBox size="lg" autoFocus />
          <p className="mt-3 text-xs text-muted-foreground">
            Arama Türkçe karakter duyarsızdır; <em>ozgurluk</em> ile{" "}
            <em>Özgürlük</em> aynı sonucu verir. Aramaya gitmek için{" "}
            <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-sans">
              /
            </kbd>{" "}
            tuşuna basın.
          </p>
        </div>
      </section>

      {/* Word of the day */}
      {wordOfDay && (
        <section className="mb-12">
          <TermLink
            headword={wordOfDay.headword}
            className="group block rounded-2xl border border-border/80 bg-card p-6 shadow-sm transition-shadow hover:shadow-md sm:p-8"
          >
            <div className="flex items-center justify-between gap-4">
              <p className="text-xs font-medium tracking-[0.2em] text-muted-foreground uppercase">
                Günün Terimi
              </p>
              <ArrowRight
                aria-hidden
                className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5"
              />
            </div>
            <h2 className="mt-3 font-serif text-3xl font-semibold tracking-tight text-primary">
              {wordOfDay.headword}
            </h2>
            <p className="mt-3 line-clamp-3 text-left leading-relaxed text-muted-foreground">
              {wordOfDay.definition}
            </p>
            <p className="mt-3 text-xs text-muted-foreground">
              {wordOfDay.dictionary_title}
            </p>
          </TermLink>
        </section>
      )}

      {/* Dictionaries */}
      <section id="sozlukler" className="mb-12 scroll-mt-20">
        <div className="mb-4 flex items-center gap-2">
          <BookOpen aria-hidden className="size-4 text-muted-foreground" />
          <h2 className="font-serif text-2xl font-semibold tracking-tight">
            Sözlükler
          </h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {dictionaries.map((d) => (
            <Link
              key={d.id}
              href={`/dictionary/${d.id}`}
              className="group rounded-2xl border border-border/80 bg-card p-5 shadow-sm transition-shadow hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-serif text-lg leading-snug font-semibold tracking-tight group-hover:text-primary">
                  {d.title}
                </h3>
                <DictionaryBadge id={d.id} />
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{d.author}</p>
              <p className="mt-3 text-xs text-muted-foreground">
                {tr(d.count)} girdi
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* Stats */}
      <section className="mb-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          { value: tr(stats.entries), label: "girdi" },
          { value: tr(stats.terms), label: "farklı terim" },
          { value: tr(stats.foreign_terms), label: "yabancı karşılık" },
          { value: tr(stats.dictionaries), label: "sözlük" },
        ].map((s) => (
          <div
            key={s.label}
            className="rounded-2xl border border-border/80 bg-card/60 p-4 text-center shadow-sm"
          >
            <p className="font-serif text-2xl font-semibold text-primary">
              {s.value}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">{s.label}</p>
          </div>
        ))}
      </section>
    </div>
  )
}
