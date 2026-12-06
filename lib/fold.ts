// Turkish text normalization — faithful port of the dataset pipeline's
// tr_lower/fold (dataset/pipeline/v5/dictionary.py), so search keys computed
// here match the headword_normalized/definition_normalized columns exactly.

/** Turkish lowercase: İ→i and I→ı before toLowerCase, NFC result. */
function trLower(s: string): string {
  return s
    .replace(/[İI]/g, (c) => (c === "İ" ? "i" : "ı"))
    .toLowerCase()
    .normalize("NFC")
}

const TR_FOLD: Record<string, string> = {
  ç: "c",
  ğ: "g",
  ı: "i",
  ö: "o",
  ş: "s",
  ü: "u",
  â: "a",
  î: "i",
  û: "u",
}

/** Diacritics- and Turkish-letter-folded search key (matches DB *_normalized columns). */
export function fold(s: string): string {
  let key = trLower(s.replace(/\u0000/g, ""))
    .replace(/[çğıöşüâîû]/g, (c) => TR_FOLD[c] ?? c)
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
  key = key.replace(/[*_`#]/g, "")
  return key.replace(/\s+/g, " ").trim()
}

/** Escape a string for use as a LIKE pattern (with ESCAPE '\'). */
export function escapeLike(s: string): string {
  return s.replace(/[\\%_]/g, (c) => "\\" + c)
}

/** Uppercase a single Turkish letter (ç→Ç, ı→I, i→İ …). */
export function trUpperChar(c: string): string {
  const map: Record<string, string> = {
    ç: "Ç",
    ğ: "Ğ",
    ı: "I",
    i: "İ",
    ö: "Ö",
    ş: "Ş",
    ü: "Ü",
  }
  return map[c] ?? c.toUpperCase()
}

/** First-letter tab key for a headword: Turkish lowercase of its first character. */
export function firstLetterTab(headword: string): string {
  const first = [...headword.normalize("NFC")][0] ?? ""
  return trLower(first)
}

/** The 29-letter Turkish alphabet in order. */
export const TURKISH_ALPHABET = [
  "a",
  "b",
  "c",
  "ç",
  "d",
  "e",
  "f",
  "g",
  "ğ",
  "h",
  "ı",
  "i",
  "j",
  "k",
  "l",
  "m",
  "n",
  "o",
  "ö",
  "p",
  "r",
  "s",
  "ş",
  "t",
  "u",
  "ü",
  "v",
  "y",
  "z",
]
