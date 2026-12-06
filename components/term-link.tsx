import Link from "next/link"

import { termSlug } from "@/lib/slug"

/** Link to a term page; headwords contain spaces, slashes and Turkish letters. */
export function TermLink({
  headword,
  className,
  children,
}: {
  headword: string
  className?: string
  children?: React.ReactNode
}) {
  return (
    <Link href={`/term/${encodeURIComponent(termSlug(headword))}`} className={className}>
      {children ?? headword}
    </Link>
  )
}
