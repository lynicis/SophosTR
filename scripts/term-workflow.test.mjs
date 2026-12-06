import assert from "node:assert/strict"
import { test } from "node:test"

const base = process.env.BASE_URL ?? "http://localhost:3105"

async function get(path) {
  const response = await fetch(new URL(path, base))
  assert.equal(response.status, 200, path)
  return response
}

test("term pages show all descriptions, foreign equivalents, and aliases", async () => {
  // "deney" merges five source records; some carry foreign equivalents.
  const page = await (await get("/term/deney")).text()
  assert.match(page, /<h1[^>]*>deney<\/h1>/)
  assert.match(page, /5<!-- --> girdi/)
  assert.match(page, /Karşılıklar: /)
})

test("aliases return the canonical term in search and typeahead", async () => {
  // "abderalı filozoflar" is an alias of "abdera okulu".
  const query = encodeURIComponent("abderali filozoflar")
  const search = await (await get(`/search?q=${query}`)).text()
  assert.match(search, /href="\/term\/abdera%20okulu"/)
  const { suggestions } = await (await get(`/api/suggest?q=${query}`)).json()
  assert.ok(suggestions.some(({ headword }) => headword === "abdera okulu"))
})

test("redirect targets render as bkz. links on the term page", async () => {
  // "acıcılık" keeps its own descriptions and points at "dolorizm".
  const page = await (await get("/term/acıcılık")).text()
  assert.match(page, /<h1[^>]*>acıcılık<\/h1>/)
  assert.match(page, /bkz\./)
  assert.match(page, /href="\/term\/dolorizm"/)
})

test("misspelled queries get did-you-mean suggestions", async () => {
  const typo = await (await get(`/search?q=${encodeURIComponent("deneym")}`)).text()
  assert.match(typo, /Bunu mu demek istediniz\?/)
  assert.match(typo, /href="\/term\/deney"/)
})

test("dictionary browse lists terms under Turkish letter tabs", async () => {
  const browse = await (await get("/dictionary/sozluk?letter=d")).text()
  assert.match(browse, /href="\/term\/dadaizm"/)
  assert.match(browse, /aria-label="Alfabe"/)
})

test("similar terms appear on term pages via pgvector", async () => {
  const page = await (await get("/term/deneyim")).text()
  assert.match(page, /Anlamca benzer terimler/)
})
