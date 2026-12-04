import { cn } from "@/lib/utils"

const STYLES: Record<string, { label: string; className: string }> = {
  sozluk: {
    label: "sozluk",
    className:
      "border-amber-600/30 bg-amber-500/10 text-amber-800 dark:text-amber-300",
  },
  sozluk: {
    label: "sozluk",
    className:
      "border-rose-600/30 bg-rose-500/10 text-rose-800 dark:text-rose-300",
  },
  "sozluk": {
    label: "Sözlük",
    className:
      "border-teal-600/30 bg-teal-500/10 text-teal-800 dark:text-teal-300",
  },
  sozluk: {
    label: "Sözlük",
    className:
      "border-violet-600/30 bg-violet-500/10 text-violet-800 dark:text-violet-300",
  },
  sophos: {
    label: "Sentez tanım",
    className: "border-primary/30 bg-primary/10 text-primary",
  },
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
      {style?.label ?? id}
    </span>
  )
}
