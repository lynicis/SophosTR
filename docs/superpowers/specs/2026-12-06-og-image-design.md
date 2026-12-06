# OG Image (static) — design

## Intent

Shared links to sophos-tr currently fall back to `/public/logo.png` — a square
1024×1024 owl logo that renders poorly as a social card. Give the site one
proper 1200×630 branded share card.

## Goals

- One static OG card used site-wide: homepage, term pages, search page.
- Card matches the site identity: warm paper background, deep-ink foreground,
  rubrication red accent, Fraunces (wordmark) + Inter (supporting copy), owl logo.
- Works identically in both toolchains (Next.js and vinext).

## Non-goals

- Per-term dynamic OG images (rejected: next/og compatibility risk on
  vinext/Workers, runtime cost — user chose static).
- Separate Twitter-specific art (same card, `summary_large_image`).

## Approaches considered

1. **Static prebuilt PNG** (chosen) — reliable in both toolchains, zero runtime cost.
2. Dynamic `opengraph-image.tsx` + ImageResponse per term — richer sharing but
   unverified in vinext; rejected.
3. Hybrid — unnecessary once static-only was chosen.

## The design

- `public/og-image.png`, 1200×630, rendered from an HTML mockup
  (`scripts/og-image.html`) via headless Chromium screenshot:
  `--window-size=1200,630`. Fraunces/Inter loaded from Google Fonts, same as the
  site. The HTML source is committed so the card is regenerable.
- Card layout: paper background; owl logo + "Sophos" wordmark in Fraunces with
  a rubrication-red rule; tagline "Türkçe Felsefe Terimleri Sözlüğü" in Inter;
  small footer line with term count ("6.230 terim") and site URL.
- Wiring in `app/layout.tsx`: `openGraph.images` → `["/og-image.png"]`,
  `twitter.card` → `"summary_large_image"`. Term/search pages keep inheriting
  the root image (their `openGraph` doesn't set `images`).

## Left to the builder

- Exact spacing/type scale of the mockup (follows the card sketch above).
- Verify Next 16 metadata merge behavior for inherited `images` in
  `node_modules/next/dist/docs/` before wiring.
