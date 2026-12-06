import { Flag } from "lucide-react"

const ISSUES_URL = "https://github.com/lynicis/SophosTR-dataset/issues/new"

/** Opens a prefilled GitHub issue with the description's context — for OCR/content fixes and site bugs. */
export function ReportButton({
  term,
  recordId,
}: {
  term: string
  recordId: string | null
}) {
  const title = `Düzeltme: ${term}`
  const body = [
    `**Terim:** ${term}`,
    ...(recordId ? [`**Kayıt:** ${recordId}`] : []),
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
