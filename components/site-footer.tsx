import Link from "next/link"

import { getDictionaries } from "@/lib/db"
import { dictionaryLabel } from "@/components/dictionary-badge"

export async function SiteFooter() {
  const dictionaries = await getDictionaries().catch(() => [])
  return (
    <footer className="mt-16 border-t border-border/70 bg-card/50">
      <div className="mx-auto grid max-w-5xl gap-8 px-4 py-10 text-sm sm:grid-cols-3 sm:px-6">
        <div>
          <p className="font-serif text-lg font-semibold text-primary">
            Sophos
          </p>
          <p className="mt-2 text-muted-foreground">
            Türkçe felsefe sözlüğünden derlendi. Tanımları REMOVEDREMOVED
          </p>
        </div>
        <div>
          <p className="mb-2 font-medium">Sözlük</p>
          <ul className="space-y-1.5 text-muted-foreground">
            {dictionaries.map((d) => (
              <li key={d.id}>
                <Link
                  href={`/dictionary/${d.id}`}
                  className="transition-colors hover:text-foreground"
                >
                  {dictionaryLabel(d.id)}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="mb-2 font-medium">Kaynaklar</p>
          <ul className="space-y-1.5 text-muted-foreground">
            <li>
              <a
                href="https://github.com/lynicis/SophosTR-dataset"
                className="transition-colors hover:text-foreground"
                target="_blank"
                rel="noopener noreferrer"
              >
                SophosTR veri seti
              </a>
            </li>
            <li>
              <a
                href="https://huggingface.co/datasets/Lynicis/sophos-tr-dataset"
                className="transition-colors hover:text-foreground"
                target="_blank"
                rel="noopener noreferrer"
              >
                Hugging Face örneği
              </a>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-border/70 py-4 text-center text-xs text-muted-foreground">
        REMOVED; buradaki içerik araştırma ve dil
        çalışmaları içindir. OCR kaynaklı hatalar olabilir. · Koyu/açık mod için{" "}
        <kbd className="rounded border border-border px-1">d</kbd>
      </div>
    </footer>
  )
}
