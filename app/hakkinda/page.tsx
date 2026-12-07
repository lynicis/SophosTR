import type { Metadata } from "next"
import Link from "next/link"

import { ISSUES_URL } from "@/components/report-button"
import { SITE_URL } from "@/lib/site"

export const metadata: Metadata = {
  title: "Hakkında",
  description:
    "Sophos Türkçe Felsefe Terimleri Sözlüğü'nün kaynakları, kapsamı, yöntemi, gizlilik yaklaşımı ve katkı yolları.",
  alternates: { canonical: "/hakkinda" },
}

export default function AboutPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    name: "Sophos hakkında",
    url: `${SITE_URL}/hakkinda`,
    mainEntity: {
      "@type": "Organization",
      name: "Sophos",
      url: SITE_URL,
    },
  }

  return (
    <article className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <h1 className="font-serif text-4xl font-semibold tracking-tight text-primary">
        Sophos hakkında
      </h1>
      <p className="mt-4 leading-relaxed text-muted-foreground">
        Sophos, Türkçe felsefe terimlerini aramaya ve tanımlarını incelemeye
        yönelik bir başvuru sözlüğüdür. Terim sayfalarında tanımların yanı sıra
        yabancı dil karşılıkları ve sözlükteki ilgili maddeler yer alır.
      </p>

      <section className="mt-10">
        <h2 className="font-serif text-2xl font-semibold">Kaynak ve yöntem</h2>
        <p className="mt-3 leading-relaxed text-muted-foreground">
          Sözlük içeriği, Hugging Face üzerinde yayımlanan Sophos Türkçe felsefe
          terimleri veri kümesinden oluşturulur. Korpus terim ve kayıt düzeyinde
          normalize edilir; arama, başlıkları, karşılıkları ve tanımları
          birlikte kullanır. Bir terimde hata veya eksik bilgi görürseniz lütfen
          kaynak ve düzeltme önerinizle bildirin.
        </p>
        <p className="mt-3">
          <a
            href="https://huggingface.co/datasets/Lynicis/turkish-philosophy-terms"
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline underline-offset-4"
          >
            Veri kümesini ve kaynak bilgilerini inceleyin
          </a>
          . İçeriğin kullanım koşulları için veri kümesinin kendi lisans ve
          açıklamalarına bakın.
        </p>
      </section>

      <section id="gizlilik" className="mt-10">
        <h2 className="font-serif text-2xl font-semibold">Gizlilik</h2>
        <p className="mt-3 leading-relaxed text-muted-foreground">
          Sophos hesap veya profil oluşturmanızı istemez. Açık/koyu tema tercihi
          tarayıcınızda saklanabilir. Terim önerisi ve düzeltme bildirimleri
          GitHub Issues üzerinden yürütülür; bu bağlantıyı kullanırsanız
          GitHub&apos;ın kendi gizlilik koşulları geçerlidir.
        </p>
      </section>

      <section className="mt-10">
        <h2 className="font-serif text-2xl font-semibold">İletişim ve katkı</h2>
        <p className="mt-3 leading-relaxed text-muted-foreground">
          Terim önermek veya hata bildirmek için{" "}
          <a
            href={ISSUES_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline underline-offset-4"
          >
            GitHub Issues sayfasını
          </a>{" "}
          kullanabilirsiniz. Kaynak sözlüğü ya da kayıt kimliğini eklemeniz,
          bildirimin değerlendirilmesini kolaylaştırır.
        </p>
        <p className="mt-4">
          <Link href="/" className="text-primary underline underline-offset-4">
            Sözlüğe dön
          </Link>
        </p>
      </section>
    </article>
  )
}
