"use client";

import { useParams } from "next/navigation";
import { useAccount } from "wagmi";
import {
  SIDE_A,
  SIDE_B,
  STATUS_DRAW,
  STATUS_OPEN,
  STATUS_SETTLED,
  useBadgeClaimed,
  useBattle,
  useClashWrite,
  useMyVote,
  useQuote,
} from "@/lib/hooks";
import { formatBps, formatPrice, priceChangeBps } from "@/lib/contracts";
import Countdown from "@/components/Countdown";
import ChallengeCard from "@/components/ChallengeCard";
import NotDeployed from "@/components/NotDeployed";

function PriceLine({ symbol, start }: { symbol: string; start: bigint }) {
  const { price, updatedAt, hasQuote } = useQuote(symbol);
  if (!hasQuote || price === undefined) {
    return <p className="text-sm text-dim">No price posted yet for {symbol}.</p>;
  }
  const change = priceChangeBps(start, price);
  return (
    <p className="text-sm">
      <span className="text-xl font-bold tabular-nums">{formatPrice(price)}</span>{" "}
      <span className={`font-bold tabular-nums ${change >= 0 ? "text-volt" : "text-blood"}`}>
        {formatBps(change)}
      </span>
      <span className="block text-xs text-dim">
        Start {formatPrice(start)} · Updated{" "}
        {updatedAt ? new Date(Number(updatedAt) * 1000).toLocaleString() : "—"}
      </span>
    </p>
  );
}

export default function BattleClient() {
  const params = useParams();
  const rawId = params.id as string;
  const id = /^\d+$/.test(rawId) ? BigInt(rawId) : BigInt(0);
  const { battle, isLoading, refetch } = useBattle(id);
  const { address, isConnected } = useAccount();
  const { side: mySide, refetch: refetchVote } = useMyVote(id);
  const { claimed, refetch: refetchClaimed } = useBadgeClaimed(id);
  const { write, isPending, error, gasless } = useClashWrite();

  if (!battle && isLoading) return <p className="text-dim">Loading battle…</p>;
  if (!battle) {
    return (
      <div className="space-y-6">
        <NotDeployed />
        <p className="text-dim">Battle #{params.id as string} does not exist.</p>
      </div>
    );
  }

  const live = battle.status === STATUS_OPEN;
  const ended = !live;
  const endedAt = Number(battle.endTime) * 1000 < Date.now();
  const iWon =
    battle.status === STATUS_SETTLED && mySide !== 0 && mySide === battle.winner;
  const total = battle.votesA + battle.votesB;
  const pctA = total > BigInt(0) ? Number((battle.votesA * BigInt(100)) / total) : 50;

  async function act(fn: string, args: unknown[]) {
    await write(fn, args);
    refetch();
    refetchVote();
    refetchClaimed();
  }

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-wider text-dim">
          Battle #{battle.id.toString()} · Season {battle.seasonId.toString()}
        </p>
        <h1 className="mt-1 font-display text-5xl uppercase leading-none sm:text-7xl">
          {battle.stockA} <span className="text-volt">vs</span> {battle.stockB}
        </h1>
        <p className="mt-2 text-sm font-bold">
          {live ? (
            <>
              Live — <Countdown endTime={battle.endTime} />
            </>
          ) : battle.status === STATUS_SETTLED ? (
            `${battle.winner === SIDE_A ? battle.stockA : battle.stockB} wins`
          ) : battle.status === STATUS_DRAW ? (
            "Draw — no badges for this one"
          ) : (
            "Ended"
          )}
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="border-2 border-volt bg-mat p-5">
          <p className="font-display text-4xl uppercase">{battle.stockA}</p>
          <PriceLine symbol={battle.stockA} start={battle.startPriceA} />
          <p className="mt-2 text-sm text-dim">
            {battle.votesA.toString()} votes · {pctA}%
          </p>
        </div>
        <div className="border-2 border-blood bg-mat p-5">
          <p className="font-display text-4xl uppercase">{battle.stockB}</p>
          <PriceLine symbol={battle.stockB} start={battle.startPriceB} />
          <p className="mt-2 text-sm text-dim">
            {battle.votesB.toString()} votes · {100 - pctA}%
          </p>
        </div>
      </div>

      <div className="flex h-3 w-full" aria-hidden="true">
        <div className="bg-volt" style={{ width: `${pctA}%` }} />
        <div className="bg-blood" style={{ width: `${100 - pctA}%` }} />
      </div>

      <section className="border-2 border-line bg-mat p-5">
        {!isConnected && (
          <p className="text-sm text-dim">
            Connect a wallet above to vote. One vote per wallet per battle.
          </p>
        )}

        {isConnected && live && mySide === 0 && (
          <>
            <h2 className="font-display text-2xl uppercase">Pick a side</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                disabled={isPending}
                onClick={() => act("vote", [id, SIDE_A])}
                className="bg-volt px-4 py-4 font-display text-2xl uppercase text-canvas hover:brightness-110 disabled:opacity-50"
              >
                Vote {battle.stockA}
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={() => act("vote", [id, SIDE_B])}
                className="bg-blood px-4 py-4 font-display text-2xl uppercase text-canvas hover:brightness-110 disabled:opacity-50"
              >
                Vote {battle.stockB}
              </button>
            </div>
            <p className="mt-3 text-xs text-dim">
              {gasless
                ? "Gasless vote — sponsored by the paymaster."
                : "Your vote is an on-chain transaction."}
            </p>
          </>
        )}

        {isConnected && live && mySide !== 0 && (
          <p className="stamp inline-block border-2 border-volt px-4 py-2 font-display text-xl uppercase text-volt">
            You voted {mySide === SIDE_A ? battle.stockA : battle.stockB}
          </p>
        )}

        {ended && endedAt && battle.status === STATUS_OPEN && (
          <>
            <h2 className="font-display text-2xl uppercase">The bell rang</h2>
            <p className="mt-1 text-sm text-dim">
              Anyone can settle this battle — the price decides the winner.
            </p>
            <button
              type="button"
              disabled={isPending || !isConnected}
              onClick={() => act("settle", [id])}
              className="mt-3 bg-volt px-4 py-2 text-sm font-bold text-canvas hover:brightness-110 disabled:opacity-50"
            >
              Settle this battle
            </button>
          </>
        )}

        {battle.status === STATUS_SETTLED && isConnected && (
          <>
            {iWon && !claimed && (
              <>
                <h2 className="font-display text-2xl uppercase text-volt">
                  You picked the winner
                </h2>
                <p className="mt-1 text-sm text-dim">
                  Claim your soulbound winner badge. One claim per voter.
                </p>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => act("claimBadge", [id])}
                  className="mt-3 bg-volt px-4 py-2 text-sm font-bold text-canvas hover:brightness-110 disabled:opacity-50"
                >
                  Claim your badge
                </button>
              </>
            )}
            {iWon && claimed && (
              <p className="font-display text-xl uppercase text-volt">
                Badge claimed — see it under My badges.
              </p>
            )}
            {!iWon && mySide !== 0 && (
              <p className="text-sm text-dim">
                Your side lost this one. The next battle is already waiting in
                the arena.
              </p>
            )}
            {mySide === 0 && (
              <p className="text-sm text-dim">
                You did not vote in this battle — no badge to claim here.
              </p>
            )}
          </>
        )}

        {error && (
          <p className="mt-3 text-sm text-blood">
            Transaction failed: {error.message.slice(0, 200)}
          </p>
        )}
        {isPending && <p className="mt-3 text-sm text-dim">Waiting for your wallet…</p>}
        {address && (
          <p className="mt-3 font-mono text-xs text-dim">
            Voting as {address.slice(0, 6)}…{address.slice(-4)}
          </p>
        )}
      </section>

      <ChallengeCard battle={battle} />

      <section className="border-2 border-line bg-mat p-5 text-sm leading-relaxed text-dim">
        <h2 className="font-display text-xl uppercase text-chalk">Battle facts</h2>
        <p className="mt-2">
          Opened at {formatPrice(battle.startPriceA)} ({battle.stockA}) and{" "}
          {formatPrice(battle.startPriceB)} ({battle.stockB}). Prices use 8
          decimals and come from the keeper-posted PricePoster feed.
        </p>
        {battle.status === STATUS_SETTLED && (
          <p className="mt-1">
            Settled at {formatPrice(battle.endPriceA)} vs{" "}
            {formatPrice(battle.endPriceB)} —{" "}
            {formatBps(priceChangeBps(battle.startPriceA, battle.endPriceA))}{" "}
            vs {formatBps(priceChangeBps(battle.startPriceB, battle.endPriceB))}.
          </p>
        )}
      </section>
    </div>
  );
}
