import { SearchBox } from "@/components/search-box"

export default function NotFound() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
      <p className="font-serif text-6xl font-semibold text-primary">404</p>
      <h1 className="mt-4 font-serif text-2xl font-semibold tracking-tight">
        Aradığınız sayfa bulunamadı
      </h1>
      <p className="mt-2 text-muted-foreground">Bir terim aramayı deneyin.</p>
      <div className="mx-auto mt-6 max-w-md">
        <SearchBox />
      </div>
    </div>
  )
}
