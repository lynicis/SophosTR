import { getSuggestions, MAX_QUERY_LENGTH } from "@/lib/db"

/** Typeahead endpoint for the search box: GET /api/suggest?q=… */
export async function GET(request: Request) {
  const q = (new URL(request.url).searchParams.get("q") ?? "").slice(
    0,
    MAX_QUERY_LENGTH
  )
  const suggestions = await getSuggestions(q)
  return Response.json(
    { suggestions },
    {
      headers: {
        "Cache-Control":
          "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
      },
    }
  )
}
