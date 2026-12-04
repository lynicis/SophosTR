import { getSuggestions } from "@/lib/db"

/** Typeahead endpoint for the search box: GET /api/suggest?q=… */
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q") ?? ""
  const suggestions = await getSuggestions(q)
  return Response.json({ suggestions })
}
