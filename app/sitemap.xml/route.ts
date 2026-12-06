import { getDictionaries, getSitemapTerms } from "@/lib/db"
import { termSlug } from "@/lib/slug"
import { SITE_URL } from "@/lib/site"

export async function GET() {
  const [dicts, terms] = await Promise.all([getDictionaries(), getSitemapTerms()])
  const termUrls = [...new Set(terms.map((term) => termSlug(term)))].map(
    (slug) => `${SITE_URL}/term/${encodeURIComponent(slug)}`
  )
  const urls = [
    `${SITE_URL}/`,
    `${SITE_URL}/hakkinda`,
    ...dicts.map((d) => `${SITE_URL}/dictionary/${d.id}`),
    ...termUrls,
  ]
  const xml =
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls
      .map((u) =>
        `<url><loc>${u.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")}</loc></url>`
      )
      .join("\n") +
    "\n</urlset>"
  return new Response(xml, {
    headers: {
      "content-type": "application/xml; charset=utf-8",
      "cache-control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  })
}
