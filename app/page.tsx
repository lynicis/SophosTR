import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { ArrowRight, BookOpen, Download } from "lucide-react"

import { SearchBox } from "@/components/search-box"
import { SITE_URL } from "@/lib/site"
import { TermLink } from "@/components/term-link"
import { getStats, getWordOfDay } from "@/lib/db"

/** Dictionary exports for e-readers and dictionary apps (built from the same corpus). */
const DOWNLOADS = [
  {
    name: "StarDict",
    format: "ZIP",
    file: "sophos-tr-stardict.zip",
    size: "9,9 MB",
    description:
      "GoldenDict, KOReader ve StarDict uyumlu uygulamalar için hazır sözlük.",
  },
  {
    name: "Dict.org (dictd)",
    format: "ZIP",
    file: "sophos-tr-dictd.zip",
    size: "11,5 MB",
    description:
      "dictd sunucusu için veritabanı; örnek yapılandırma paketin içinde.",
  },
  {
    name: "Kobo",
    format: "ZIP",
    file: "sophos-tr-kobo.zip",
    size: "7,2 MB",
    description:
      "Hazır Kobo sözlüğü; zip dosyasını .kobo/custom-dict/ klasörüne kopyalayın.",
  },
  {
    name: "Kindle",
    format: "MOBI",
    file: "sophos-tr-kindle.mobi",
    size: "8,9 MB",
    description:
      "Hazır Kindle sözlüğü (MOBI); USB ile documents/dictionaries/ klasörüne kopyalayın.",
  },
  {
    name: "EPUB",
    format: "EPUB",
    file: "sophos-tr.epub",
    size: "15,4 MB",
    description:
      "Alfabetik gezinmeli başvuru e-kitabı; açılır sözlük değildir.",
  },
]

export const revalidate = 3600

export const metadata: Metadata = { alternates: { canonical: "/" } }

const tr = (n: number) => n.toLocaleString("tr-TR")

export default async function HomePage() {
  const [stats, wordOfDay] = await Promise.all([getStats(), getWordOfDay()])
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Sophos",
    url: SITE_URL,
    inLanguage: "tr",
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${SITE_URL}/search?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  }

  return (
    <div className="relative">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      {/* brand wash behind the hero — full-bleed from just below the header */}
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 -z-10 h-80 bg-gradient-to-b from-primary/[0.07] via-primary/[0.02] to-transparent"
      />
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        {/* Hero */}
        <section className="pt-16 pb-12 text-center sm:pt-24">
        <Image
          src="/icon.svg"
          alt="Sophos — Türkçe felsefe sözlüğü baykuş logosu"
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
          Türkçe felsefe sözlüğünden {tr(stats.entries)} girdi. Arama,
          eşleşen terimleri kısa tanımlarıyla listeler; tanımı ve yabancı
          karşılığını görmek için terim sayfasına gidin.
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
            <div className="flex items-baseline justify-between gap-4">
              <p className="text-xs font-medium tracking-[0.2em] text-muted-foreground uppercase">
                Günün Terimi{" "}
                <span className="font-normal tracking-normal text-muted-foreground/70 normal-case">
                  {new Date().toLocaleDateString("tr-TR", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </span>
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
          </TermLink>
        </section>
      )}

      {/* Stats */}
      <section className="mb-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
        {[
          { value: tr(stats.entries), label: "girdi" },
          { value: tr(stats.terms), label: "farklı terim" },
          { value: tr(stats.foreign_terms), label: "yabancı karşılık" },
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

      {/* E-book dictionary downloads */}
      <section id="indir" className="mt-12 mb-4 scroll-mt-20">
        <div className="mb-4 flex items-center gap-2">
          <BookOpen aria-hidden className="size-4 text-muted-foreground" />
          <h2 className="font-serif text-2xl font-semibold tracking-tight">
            E-kitap sözlükleri
          </h2>
        </div>
        <p className="mb-4 text-sm text-muted-foreground">
          Aynı içerik e-okuyucu ve sözlük uygulamaları için hazırlandı; tüm
          biçimler kullanıma hazırdır.
        </p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {DOWNLOADS.map((d) => (
            <a
              key={d.file}
              href={`/downloads/${d.file}`}
              download
              className="group flex flex-col rounded-2xl border border-border/80 bg-card p-5 shadow-sm transition-shadow hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-serif text-lg leading-snug font-semibold tracking-tight group-hover:text-primary">
                  {d.name}
                </h3>
                <span className="mt-0.5 shrink-0 rounded-full border border-border bg-muted px-2 py-0.5 text-[10px] font-medium tracking-wide text-muted-foreground">
                  {d.format}
                </span>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                {d.description}
              </p>
              <p className="mt-4 flex items-center gap-2 border-t border-border/60 pt-3 text-xs text-muted-foreground">
                <Download
                  aria-hidden
                  className="size-3.5 shrink-0 transition-colors group-hover:text-primary"
                />
                <span className="truncate">{d.file}</span>
                <span className="ml-auto shrink-0">{d.size}</span>
              </p>
            </a>
          ))}
        </div>
      </section>
      <section className="mt-12 mb-4 rounded-2xl border border-border/80 bg-card/60 p-6">
        <h2 className="font-serif text-2xl font-semibold tracking-tight">
          Türkçe felsefe terimleri sözlüğü
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          Sophos, Türkçe felsefe terimlerini tanımları, yabancı dil
          karşılıkları ve ilgili maddelerle birlikte sunar. Sözlüğün kapsamı,
          kaynakları ve katkı yolları için{" "}
          <Link
            href="/hakkinda"
            className="text-primary underline underline-offset-4"
          >
            hakkında sayfasını inceleyin
          </Link>
          .
        </p>
      </section>
      </div>
    </div>
  )
}
