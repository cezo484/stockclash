"use client";

import { useAccount } from "wagmi";
import { SEASON_ID } from "@/lib/contracts";
import { useClashWrite, useMySeasonWins, useSeason } from "@/lib/hooks";
import { shortAddress } from "@/lib/contracts";
import NotDeployed from "@/components/NotDeployed";
import Countdown from "@/components/Countdown";
import Link from "next/link";

const ZERO = "0x0000000000000000000000000000000000000000";

export default function SeasonPage() {
  const { address, isConnected } = useAccount();
  const season = useSeason(SEASON_ID);
  const myWins = useMySeasonWins(SEASON_ID);
  const { write, isPending, error } = useClashWrite();

  const ended =
    season.endTime !== undefined && Number(season.endTime) * 1000 < Date.now();
  const iAmChampion =
    isConnected &&
    season.champion !== undefined &&
    season.champion.toLowerCase() === address?.toLowerCase();

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-wider text-dim">
          Season {SEASON_ID.toString()}
        </p>
        <h1 className="mt-1 font-display text-5xl uppercase leading-none sm:text-6xl">
          {season.name ?? "Season 1 — Opening Week"}
        </h1>
        <p className="mt-3 max-w-xl text-base leading-relaxed text-dim">
          Six seed duels, one week, one champion. Every winner badge you claim
          counts as a win. The season leader takes the soulbound Season
          Champion badge when the season closes.
        </p>
      </header>

      <NotDeployed />

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="border-2 border-line bg-mat p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-dim">Status</p>
          <p className="mt-1 font-display text-2xl uppercase">
            {season.finalized ? "Finalized" : ended ? "Ended — not finalized" : "Live"}
          </p>
          {season.endTime !== undefined && !ended && (
            <p className="mt-1 text-sm text-dim">
              Ends in <Countdown endTime={season.endTime} />
            </p>
          )}
        </div>
        <div className="border-2 border-line bg-mat p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-dim">
            Season leader
          </p>
          <p className="mt-1 font-mono text-lg font-bold text-volt">
            {season.leader && season.leader !== ZERO
              ? shortAddress(season.leader)
              : "No leader yet"}
          </p>
          <p className="text-sm text-dim">{season.leaderWins.toString()} wins</p>
        </div>
        <div className="border-2 border-line bg-mat p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-dim">Your wins</p>
          <p className="mt-1 font-display text-2xl">{myWins.toString()}</p>
          <p className="text-sm text-dim">
            <Link href="/leaderboard" className="font-bold text-volt hover:underline">
              Full leaderboard
            </Link>
          </p>
        </div>
      </section>

      <section className="border-2 border-line bg-mat p-5">
        <h2 className="font-display text-2xl uppercase">Champion badge</h2>
        {season.finalized ? (
          <>
            <p className="mt-1 text-sm text-dim">
              Champion:{" "}
              {season.champion && season.champion !== ZERO
                ? shortAddress(season.champion)
                : "none — no wins this season"}
              {season.championClaimed ? " · badge claimed" : " · badge unclaimed"}
            </p>
            {iAmChampion && !season.championClaimed && (
              <button
                type="button"
                disabled={isPending}
                onClick={() => write("claimSeasonBadge", [SEASON_ID])}
                className="mt-3 bg-volt px-4 py-2 text-sm font-bold text-canvas hover:brightness-110 disabled:opacity-50"
              >
                Claim the champion badge
              </button>
            )}
          </>
        ) : ended ? (
          <>
            <p className="mt-1 text-sm text-dim">
              The season ended. Anyone can finalize it — that locks in the
              champion from the leaderboard.
            </p>
            <button
              type="button"
              disabled={isPending || !isConnected}
              onClick={() => write("finalizeSeason", [SEASON_ID])}
              className="mt-3 bg-volt px-4 py-2 text-sm font-bold text-canvas hover:brightness-110 disabled:opacity-50"
            >
              Finalize Season 1
            </button>
          </>
        ) : (
          <p className="mt-1 text-sm text-dim">
            The champion badge unlocks when the season ends and is finalized.
            Until then, every win moves you up the table.
          </p>
        )}
        {error && (
          <p className="mt-2 text-sm text-blood">
            Transaction failed: {error.message.slice(0, 200)}
          </p>
        )}
      </section>
    </div>
  );
}
