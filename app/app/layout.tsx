import type { Metadata } from "next";
import { Suspense } from "react";
import { Anton, Archivo } from "next/font/google";
import Link from "next/link";
import "./globals.css";
import Providers from "./providers";
import ConnectButton from "@/components/ConnectButton";
import TickerTape from "@/components/TickerTape";
import { APP_URL } from "@/lib/contracts";

const anton = Anton({
  variable: "--font-anton",
  subsets: ["latin"],
  weight: "400",
});

const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  weight: ["400", "500", "700", "800"],
});

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  title: "StockClash — Tokenized stocks fight. You pick the winner.",
  description:
    "Two tokenized stocks enter the arena. Vote on-chain for a side, the winner is settled from the price, winners claim a soulbound badge. No money moves — a fan game on Base Sepolia.",
  openGraph: {
    title: "StockClash — Tokenized stocks fight. You pick the winner.",
    description:
      "Vote on-chain for your side. Winners take a soulbound badge.",
    images: [{ url: "/api/og", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "StockClash — Tokenized stocks fight. You pick the winner.",
    description:
      "Vote on-chain for your side. Winners take a soulbound badge.",
    images: ["/api/og"],
  },
  other: {
    "fc:frame": "vNext",
    "fc:frame:image": `${APP_URL}/api/og`,
    "fc:frame:button:1": "Enter the arena",
    "fc:frame:button:1:action": "link",
    "fc:frame:button:1:target": APP_URL,
  },
};

const NAV = [
  { href: "/", label: "Arena" },
  { href: "/propose", label: "Propose" },
  { href: "/leaderboard", label: "Leaders" },
  { href: "/badges", label: "My badges" },
  { href: "/season", label: "Season" },
];

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${anton.variable} ${archivo.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        {/*
          OnchainKitProvider generates an id with crypto.randomUUID()
          during render, which static prerendering rejects. The Suspense
          boundary streams it in instead of prerendering it.
        */}
        <Suspense
          fallback={
            <div className="flex min-h-screen items-center justify-center">
              <p className="font-display text-3xl uppercase">
                Loading the arena…
              </p>
            </div>
          }
        >
          <Providers>
          <header className="border-b-2 border-line bg-canvas">
            <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
              <Link href="/" className="flex items-baseline gap-2">
                <span className="font-display text-2xl uppercase tracking-wide sm:text-3xl">
                  Stock<span className="text-volt">Clash</span>
                </span>
                <span className="hidden text-xs font-bold uppercase tracking-wider text-dim sm:inline">
                  Base Sepolia
                </span>
              </Link>
              <div className="flex items-center gap-3">
                <nav className="hidden items-center gap-4 text-sm font-bold md:flex" aria-label="Main">
                  {NAV.map((n) => (
                    <Link key={n.href} href={n.href} className="hover:text-volt">
                      {n.label}
                    </Link>
                  ))}
                </nav>
                <ConnectButton />
              </div>
            </div>
            <TickerTape />
          </header>

          <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-24 pt-6 sm:pt-8 md:pb-12">
            {children}
          </main>

          <footer className="border-t-2 border-line px-4 py-6">
            <div className="mx-auto max-w-5xl text-sm leading-relaxed text-dim">
              <p>
                StockClash is a fan game, not a wager. No money moves through
                it: votes are free apart from gas, and there is nothing to
                buy. Winners are settled from posted prices and take a
                soulbound badge. Built for the Base Stocks Maxxing Builder
                Quest 2026, Meme track.
              </p>
              <p className="mt-2 font-mono text-xs">
                Base Sepolia · Chain 84532 · One vote per wallet per battle
              </p>
            </div>
          </footer>

          <nav
            className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t-2 border-line bg-canvas md:hidden"
            aria-label="Main"
          >
            {NAV.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className="py-3 text-center text-xs font-bold"
              >
                {n.label}
              </Link>
            ))}
          </nav>
          </Providers>
        </Suspense>
      </body>
    </html>
  );
}
