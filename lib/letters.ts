import { firstLetterTab, TURKISH_ALPHABET } from "@/lib/fold"

/** Letter tabs for the dictionary index, in Turkish alphabet order with extras last. */
export function letterTabs(counts: { c: string; n: number }[]): {
  tabs: string[]
  totals: Map<string, number>
} {
  const totals = new Map<string, number>()
  for (const { c, n } of counts) {
    const tab = firstLetterTab(c)
    totals.set(tab, (totals.get(tab) ?? 0) + n)
  }
  const tabs = [...totals.keys()].sort((a, b) => {
    const ia = TURKISH_ALPHABET.indexOf(a)
    const ib = TURKISH_ALPHABET.indexOf(b)
    if (ia === -1 && ib === -1) return a.localeCompare(b, "tr")
    if (ia === -1) return 1
    if (ib === -1) return -1
    return ia - ib
  })
  return { tabs, totals }
}

/** Canonical dictionary index URL for a letter/page pair (self-canonical per page). */
export function dictionaryHref(id: string, letter: string, page = 1): string {
  const params = new URLSearchParams()
  if (letter) params.set("letter", letter)
  if (page > 1) params.set("page", String(page))
  const query = params.toString()
  return `/dictionary/${id}${query ? `?${query}` : ""}`
}

/** Resolve `?letter=&page=` against the data so metadata and page render agree. */
export function resolveDictionaryView(
  counts: { c: string; n: number }[],
  searchParams: { letter?: string | string[]; page?: string | string[] },
  perPage: number
): { tabs: string[]; active: string; page: number; totalPages: number } {
  const { tabs, totals } = letterTabs(counts)
  const requested = Array.isArray(searchParams.letter)
    ? searchParams.letter[0]
    : searchParams.letter
  const active =
    requested && totals.has(requested) ? requested : (tabs[0] ?? "")
  const totalPages = Math.max(1, Math.ceil((totals.get(active) ?? 0) / perPage))
  const raw = Number(
    Array.isArray(searchParams.page) ? searchParams.page[0] : searchParams.page
  )
  const parsed = Number.isFinite(raw) ? Math.trunc(raw) : 1
  return {
    tabs,
    active,
    totalPages,
    page: Math.min(Math.max(1, parsed), totalPages),
  }
}
