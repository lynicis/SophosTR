import { Flag } from "lucide-react"

import type { TermEntry } from "@/lib/db"
import { dictionaryLabel } from "@/components/dictionary-badge"

const ISSUES_URL = "https://github.com/lynicis/SophosTR-dataset/issues/new"

/** Opens a prefilled GitHub issue with the entry's context — for OCR/content fixes and site bugs. */
export function ReportButton({ entry }: { entry: TermEntry }) {
  const title = `Düzeltme: ${entry.headword} (${entry.dictionary_id})`
  const body = [
    `**Terim:** ${entry.headword}`,
    `**${entry.id === null ? "Kaynak" : "Sözlük"}:** ${dictionaryLabel(entry.dictionary_id)}`,
    ...(entry.id === null
      ? []
      : [`**Girdi:** #${entry.id}${entry.page ? ` (s. ${entry.page})` : ""}`]),
    "",
    "**Sorun türü:** içerik düzeltmesi ya da site hatası (uygun olanı seçin)",
    "",
    "**Açıklama:**",
    "<!-- Neyin yanlış olduğu: OCR hatası, eksik ya da hatalı tanım, çalışmayan bağlantı… -->",
  ].join("\n")

  const href = `${ISSUES_URL}?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title="GitHub'da sorun aç"
      className="-mx-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs text-muted-foreground transition-colors hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/30 focus-visible:outline-none"
    >
      <Flag aria-hidden className="size-3" />
      Düzeltme bildir
    </a>
  )
}
