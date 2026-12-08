"use client";

import Link from "next/link";
import { STATUS_DRAW, STATUS_OPEN, STATUS_SETTLED, type Battle, useQuote } from "@/lib/hooks";
import { formatBps, formatPrice, priceChangeBps } from "@/lib/contracts";
import Countdown from "./Countdown";

function SidePrice({ symbol, start }: { symbol: string; start: bigint }) {
  const { price, hasQuote } = useQuote(symbol);
  if (!hasQuote || price === undefined) {
    return <span className="text-sm text-dim">Price not posted yet</span>;
  }
  const change = priceChangeBps(start, price);
  return (
    <span className="block">
      <span className="text-xl font-bold tabular-nums">{formatPrice(price)}</span>{" "}
      <span
        className={`text-sm font-bold tabular-nums ${change >= 0 ? "text-volt" : "text-blood"}`}
      >
        {formatBps(change)}
      </span>
    </span>
  );
}

function statusLabel(b: Battle): string {
  if (b.status === STATUS_OPEN) return "Live";
  if (b.status === STATUS_SETTLED)
    return b.winner === 1 ? `${b.stockA} wins` : `${b.stockB} wins`;
  if (b.status === STATUS_DRAW) return "Draw";
  return "Ended";
}

/**
 * One duel as a VERSUS split: two angled corners, a VS medallion in the
 * middle, vote bars underneath. The whole strip links to the battle page.
 */
export default function Versus({ battle, featured }: { battle: Battle; featured?: boolean }) {
  const total = battle.votesA + battle.votesB;
  const pctA = total > BigInt(0) ? Number((battle.votesA * BigInt(100)) / total) : 50;
  const pctB = total > BigInt(0) ? 100 - pctA : 50;
  const live = battle.status === STATUS_OPEN;

  return (
    <Link
      href={`/battle/${battle.id}`}
      className="block border-2 border-line bg-mat transition-colors hover:border-chalk focus-visible:outline-volt"
      aria-label={`${battle.stockA} versus ${battle.stockB}, battle ${battle.id}`}
    >
      <div className="flex items-center justify-between border-b-2 border-line px-4 py-2 text-xs font-bold uppercase tracking-wider">
        <span className="text-dim">
          Battle #{battle.id.toString()} · Season {battle.seasonId.toString()}
        </span>
        <span className={live ? "text-volt" : "text-dim"}>
          {live ? <Countdown endTime={battle.endTime} /> : statusLabel(battle)}
        </span>
      </div>

      <div className="relative grid grid-cols-2">
        <div className="clip-slant-l bg-volt/10 px-4 py-5 sm:px-6">
          <p
            className={`font-display uppercase leading-none ${featured ? "text-5xl sm:text-7xl" : "text-4xl sm:text-5xl"}`}
          >
            {battle.stockA}
          </p>
          <div className="mt-2 text-chalk">
            <SidePrice symbol={battle.stockA} start={battle.startPriceA} />
          </div>
          <p className="mt-1 text-xs text-dim">
            {battle.votesA.toString()} votes · {pctA}%
          </p>
        </div>
        <div className="clip-slant-r bg-blood/10 px-4 py-5 text-right sm:px-6">
          <p
            className={`font-display uppercase leading-none ${featured ? "text-5xl sm:text-7xl" : "text-4xl sm:text-5xl"}`}
          >
            {battle.stockB}
          </p>
          <div className="mt-2 text-chalk">
            <SidePrice symbol={battle.stockB} start={battle.startPriceB} />
          </div>
          <p className="mt-1 text-xs text-dim">
            {battle.votesB.toString()} votes · {pctB}%
          </p>
        </div>
        <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <span className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-chalk bg-canvas font-display text-lg sm:h-14 sm:w-14">
            VS
          </span>
        </div>
      </div>

      <div className="flex h-2.5 w-full" aria-hidden="true">
        <div className="bg-volt" style={{ width: `${pctA}%` }} />
        <div className="bg-blood" style={{ width: `${pctB}%` }} />
      </div>

      <div className="flex items-center justify-between px-4 py-2.5 text-sm">
        <span className="font-bold">
          {total.toString()} votes total
        </span>
        <span className="font-bold text-volt">
          {live ? "Vote now" : "See result"}
        </span>
      </div>
    </Link>
  );
}
