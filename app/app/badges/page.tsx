"use client";

import { useAccount } from "wagmi";
import { useMyBadges } from "@/lib/hooks";
import NotDeployed from "@/components/NotDeployed";
import Link from "next/link";

export default function BadgesPage() {
  const { address, isConnected } = useAccount();
  const { badges, loading } = useMyBadges();

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-5xl uppercase leading-none sm:text-6xl">
          My badges
        </h1>
        <p className="mt-3 max-w-xl text-base leading-relaxed text-dim">
          Soulbound — they cannot be transferred or sold. Battle winner badges
          come from voting for the winning side; the Season Champion badge
          goes to the season leader.
        </p>
      </header>

      <NotDeployed />

      {!isConnected && (
        <p className="border-2 border-line bg-mat p-5 text-sm text-dim">
          Connect a wallet to see your badges.
        </p>
      )}

      {isConnected && loading && <p className="text-dim">Reading your badges…</p>}

      {isConnected && !loading && badges.length === 0 && (
        <div className="border-2 border-line bg-mat p-5 text-sm leading-relaxed text-dim">
          <p>No badges yet.</p>
          <p className="mt-1">
            Vote in a live battle — when your side wins, claim the badge on
            the battle page.{" "}
            <Link href="/" className="font-bold text-volt hover:underline">
              Go to the arena
            </Link>
          </p>
          <p className="mt-3 font-mono text-xs">
            {address} — badges are read from on-chain BadgeMinted events,
            because ClashBadge is not ERC721Enumerable.
          </p>
        </div>
      )}

      {badges.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          {badges.map((b) => (
            <article key={b.tokenId.toString()} className="border-2 border-line bg-mat">
              <div className="border-b-2 border-dashed border-line bg-canvas px-4 py-3">
                <p className="text-xs font-bold uppercase tracking-wider text-dim">
                  {b.kind === 2 ? "Season Champion" : "Battle Winner"} · #
                  {b.tokenId.toString()}
                </p>
                <p className="mt-1 font-display text-3xl uppercase leading-none">
                  {b.kind === 2 ? (
                    <>Season {b.seasonId.toString()} Champion</>
                  ) : (
                    <>
                      {b.side === 1 ? b.stockA : b.stockB}{" "}
                      <span className="text-volt">won</span>
                    </>
                  )}
                </p>
              </div>
              <div className="stub-cut" aria-hidden="true" />
              <div className="px-4 py-3 text-sm text-dim">
                {b.kind === 1 && (
                  <p>
                    Battle #{b.battleId.toString()} — {b.stockA} vs {b.stockB} ·
                    Season {b.seasonId.toString()}
                  </p>
                )}
                {b.kind === 2 && (
                  <p>Season {b.seasonId.toString()} — most winning votes.</p>
                )}
                <p className="mt-1 font-mono text-xs">
                  Soulbound · non-transferable
                </p>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
