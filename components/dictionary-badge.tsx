import { cn } from "@/lib/utils"

const STYLES: Record<string, { label: string; className: string }> = {
  sozluk: {
    label: "Sözlük",
    className:
      "border-amber-600/30 bg-amber-500/10 text-amber-800 dark:text-amber-300",
  },
  sophos: {
    label: "Sentez tanım",
    className: "border-primary/30 bg-primary/10 text-primary",
  },
}

/** Neutral label for a dictionary id; never falls back to the id itself. */
export function dictionaryLabel(id: string): string {
  return STYLES[id]?.label ?? "Sözlük"
}

export function DictionaryBadge({
  id,
  className,
}: {
  id: string
  className?: string
}) {
  const style = STYLES[id]
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium tracking-wide",
        style?.className ?? "border-border bg-muted text-muted-foreground",
        className
      )}
    >
      {dictionaryLabel(id)}
    </span>
  )
}
