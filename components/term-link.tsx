import Link from "next/link"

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
    <Link href={`/term/${encodeURIComponent(headword)}`} className={className}>
      {children ?? headword}
    </Link>
  )
}
