"use client"

import { useEffect, useId, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { Search } from "lucide-react"

import { DictionaryBadge } from "@/components/dictionary-badge"
import type { Suggestion } from "@/lib/db"
import { cn } from "@/lib/utils"
import { termSlug } from "@/lib/slug"

/** Server-rendered GET form to /search with a typeahead dropdown of term recommendations. */
export function SearchBox({
  defaultValue = "",
  autoFocus = false,
  size = "md",
  className,
}: {
  defaultValue?: string
  autoFocus?: boolean
  size?: "md" | "lg"
  className?: string
}) {
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  const [value, setValue] = useState(defaultValue)
  const [items, setItems] = useState<Suggestion[]>([])
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const listId = useId()

  // "/" focuses the box from anywhere
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.repeat ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey
      )
        return
      if (event.key !== "/") return
      const target = event.target
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
      ) {
        return
      }
      event.preventDefault()
      inputRef.current?.focus()
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  // debounced typeahead fetch
  useEffect(() => {
    const query = value.trim()
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      if (query.length < 2) {
        setItems([])
        return
      }
      try {
        const res = await fetch(`/api/suggest?q=${encodeURIComponent(query)}`, {
          signal: controller.signal,
        })
        if (!res.ok) return
        const data: { suggestions: Suggestion[] } = await res.json()
        setItems(data.suggestions)
        setActive(-1)
        setOpen(document.activeElement === inputRef.current)
      } catch {
        // aborted or offline; keep the form fallback
      }
    }, 150)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [value])

  function goTo(headword: string) {
    setOpen(false)
    setValue(headword)
    router.push(`/term/${encodeURIComponent(termSlug(headword))}`)
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (!open || items.length === 0) return
    if (event.key === "ArrowDown") {
      event.preventDefault()
      setActive((a) => (a + 1) % items.length)
    } else if (event.key === "ArrowUp") {
      event.preventDefault()
      setActive((a) => (a <= 0 ? items.length - 1 : a - 1))
    } else if (event.key === "Enter" && active >= 0 && items[active]) {
      event.preventDefault()
      goTo(items[active].headword)
    } else if (event.key === "Escape") {
      event.preventDefault()
      setOpen(false)
    }
  }

  return (
    <form
      action="/search"
      method="get"
      role="search"
      className={cn("relative w-full", className)}
    >
      <Search
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <input
        ref={inputRef}
        type="search"
        name="q"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onFocus={() => {
          if (items.length > 0) setOpen(true)
        }}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        autoFocus={autoFocus}
        autoComplete="off"
        enterKeyHint="search"
        placeholder="Terim ara: aksiyom, aporia, bilinç…"
        aria-label="Terim ara"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={
          open && active >= 0 ? `${listId}-option-${active}` : undefined
        }
        className={cn(
          "w-full rounded-full border border-input bg-card text-foreground shadow-sm transition-all outline-none",
          "placeholder:text-muted-foreground/70 focus:border-ring focus:ring-3 focus:ring-ring/25",
          "[&::-webkit-search-cancel-button]:appearance-none",
          size === "lg" ? "h-13 pr-5 pl-11 text-base" : "h-9 pr-4 pl-10 text-sm"
        )}
      />

      {open && items.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Terim önerileri"
          className="absolute top-full right-0 left-0 z-50 mt-2 max-h-96 list-none overflow-auto rounded-2xl border border-border bg-popover p-1.5 shadow-lg"
        >
          {items.map((item, i) => (
            <li
              key={item.headword}
              id={`${listId}-option-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault()
                goTo(item.headword)
              }}
              onMouseMove={() => setActive(i)}
              className={cn(
                "flex cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2",
                i === active && "bg-accent"
              )}
            >
              <span className="min-w-0 truncate font-serif text-base font-semibold tracking-tight">
                {item.headword}
              </span>
              <span className="flex shrink-0 gap-1">
                {item.dictionaries.map((d) => (
                  <DictionaryBadge
                    key={d}
                    id={d}
                    className="px-1.5 py-0 text-[10px]"
                  />
                ))}
              </span>
            </li>
          ))}
        </ul>
      )}
    </form>
  )
}
