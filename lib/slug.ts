import slugify from "slugify"

import { fold } from "@/lib/fold"

// slugify's charmap transliterates rare OCR characters in headwords (†→+, ø→o,
// ”→"); parking them in plane-15 private-use code points keeps them verbatim so
// the slug stays exactly the folded key with spaces as hyphens.
const TRANSLITERATED = /[^\w\s.,'()/:;!?"$+~@-]/g

/** URL slug for a term page: the folded key with spaces as hyphens. */
export function termSlug(headword: string): string {
  const parked = fold(headword).replace(TRANSLITERATED, (c) => {
    const cp = c.codePointAt(0) ?? 0
    return cp <= 0xffff ? String.fromCodePoint(0xf0000 + cp) : c
  })
  return slugify(parked, {
    locale: "tr",
    lower: true,
    // keep every character fold keeps (the default would drop , ; ? / …)
    remove: /\0/g,
    // trailing hyphens are meaningful ("hiper-", "meta-")
    trim: false,
  }).replace(/[\u{f0000}-\u{ffffd}]/gu, (c) =>
    String.fromCodePoint((c.codePointAt(0) ?? 0) - 0xf0000)
  )
}
