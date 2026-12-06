import "./globals.css"
import type { Metadata } from "next"
import { Fraunces, Inter } from "next/font/google"
import { SITE_URL } from "@/lib/site"
import { SiteHeader } from "@/components/site-header"
import { SiteFooter } from "@/components/site-footer"
import { ThemeProvider } from "@/components/theme-provider"

const inter = Inter({
  subsets: ["latin", "latin-ext"],
  variable: "--font-sans",
})
const fraunces = Fraunces({
  subsets: ["latin", "latin-ext"],
  variable: "--font-fraunces",
})

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Sophos — Türkçe Felsefe Terimleri Sözlüğü",
    template: "%s — Sophos",
  },
  description:
    "Türkçe felsefe terimleri sözlüğü: terim tanımları, yabancı karşılıkları ve çapraz başvurular tek aramada. E-okuyucular için hazır sözlük dosyaları ücretsiz.",
  openGraph: {
    type: "website",
    siteName: "Sophos",
    locale: "tr_TR",
    url: "/",
    images: [{ url: "/og-image.png", alt: "Sophos baykuş logosu, Sophos yazısı ve Türkçe Felsefe Terimleri Sözlüğü etiketi taşıyan paylaşım kartı" }],
  },
  twitter: { card: "summary_large_image" },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="tr"
      suppressHydrationWarning
      className={`${inter.variable} ${fraunces.variable} font-sans antialiased`}
    >
      <body className="flex min-h-svh flex-col bg-background text-foreground">
        <ThemeProvider>
          <SiteHeader />
          <main className="flex-1">{children}</main>
          <SiteFooter />
        </ThemeProvider>
      </body>
    </html>
  )
}
