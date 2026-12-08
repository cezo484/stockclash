"use client";

import { SEASON_ID } from "@/lib/contracts";
import { useLeaderboard, useSeason } from "@/lib/hooks";
import { shortAddress } from "@/lib/contracts";
import NotDeployed from "@/components/NotDeployed";
import Link from "next/link";

const ZERO = "0x0000000000000000000000000000000000000000";

export default function LeaderboardPage() {
  const { rows, loading } = useLeaderboard(SEASON_ID);
  const { leader, leaderWins } = useSeason(SEASON_ID);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-5xl uppercase leading-none sm:text-6xl">
          Season leaders
        </h1>
        <p className="mt-3 max-w-xl text-base leading-relaxed text-dim">
          One win per battle where you voted for the winning side and claimed
          the badge. The season leader takes the Season Champion badge when
          the season ends.
        </p>
      </header>

      <NotDeployed />

      <section className="border-2 border-volt bg-mat p-5">
        <p className="text-xs font-bold uppercase tracking-wider text-dim">
          Season leader
        </p>
        {leader && leader !== ZERO ? (
          <>
            <p className="mt-1 font-mono text-2xl font-bold text-volt">
              {shortAddress(leader)}
            </p>
            <p className="text-sm text-dim">
              {leaderWins.toString()} winning votes
            </p>
          </>
        ) : (
          <p className="mt-1 text-sm text-dim">
            No leader yet — no winner badge has been claimed this season.
          </p>
        )}
      </section>

      {loading && <p className="text-dim">Reading the chain…</p>}

      {!loading && rows.length === 0 && (
        <p className="border-2 border-line bg-mat p-5 text-sm text-dim">
          No wins on the board yet. Vote in a live battle, and when your side
          wins, claim the badge — that is how you get on this table.
        </p>
      )}

      {rows.length > 0 && (
        <ol className="border-2 border-line">
          {rows.map((row, i) => (
            <li
              key={row.voter}
              className="flex items-center gap-4 border-b-2 border-line bg-mat px-4 py-3 last:border-b-0"
            >
              <span className="font-display text-3xl text-volt w-12">
                {i + 1}
              </span>
              <span className="flex-1 font-mono text-sm">{shortAddress(row.voter)}</span>
              <span className="font-display text-2xl">
                {row.wins} {row.wins === 1 ? "win" : "wins"}
              </span>
            </li>
          ))}
        </ol>
      )}

      <p className="text-sm text-dim">
        <Link href="/season" className="font-bold text-volt hover:underline">
          Season 1 page
        </Link>{" "}
        — champion badge status and season close.
      </p>
    </div>
  );
}
