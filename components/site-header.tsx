import Image from "next/image"
import Link from "next/link"
import { Search } from "lucide-react"

import { ThemeToggle } from "@/components/theme-toggle"

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-5xl items-center gap-4 px-4 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2">
          <Image src="/icon.svg" alt="" width={28} height={28} unoptimized />
          <span className="flex items-baseline gap-1.5">
            <span className="font-serif text-2xl font-semibold tracking-tight text-primary">
              Sophos
            </span>
            <span className="hidden text-xs text-muted-foreground sm:inline">
              felsefe terimleri
            </span>
          </span>
        </Link>
        <div className="ml-auto flex items-center gap-4">
          <Link
            href="/search"
            aria-label="Ara"
            className="rounded-full p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:hidden"
          >
            <Search className="size-5" />
          </Link>
          <ThemeToggle />
        </div>
      </div>
    </header>
  )
}
