"use client";

import Link from "next/link";
import { STATUS_OPEN, useBattles } from "@/lib/hooks";
import { CONTRACTS_DEPLOYED, SEED_BATTLES } from "@/lib/contracts";
import Versus from "@/components/Versus";
import NotDeployed from "@/components/NotDeployed";

export default function ArenaPage() {
  const { battles, isLoading } = useBattles();
  const open = battles.filter((b) => b.status === STATUS_OPEN);
  const settled = battles.filter((b) => b.status !== STATUS_OPEN);
  const featured = open[0];
  const totalVotes = battles.reduce(
    (sum, b) => sum + Number(b.votesA + b.votesB),
    0,
  );

  return (
    <div className="space-y-8">
      <section>
        <h1 className="font-display text-5xl uppercase leading-[0.95] sm:text-7xl">
          Stocks don&rsquo;t get watched.
          <br />
          <span className="text-volt">They fight.</span>
        </h1>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-dim">
          Two tokenized stocks enter the arena. You vote on-chain for a side.
          When the bell rings, the price decides the winner — and voters on
          the winning side take a soulbound badge. One vote per wallet per
          battle. No money moves.
        </p>
        <div className="mt-5 flex flex-wrap gap-x-8 gap-y-2 border-y-2 border-line py-3 text-sm font-bold">
          <span>
            <span className="font-display text-2xl text-volt">{open.length}</span>{" "}
            live battles
          </span>
          <span>
            <span className="font-display text-2xl text-volt">{settled.length}</span>{" "}
            settled
          </span>
          <span>
            <span className="font-display text-2xl text-volt">{totalVotes}</span>{" "}
            votes on-chain
          </span>
        </div>
      </section>

      <NotDeployed />

      {CONTRACTS_DEPLOYED && isLoading && (
        <p className="text-dim">Loading the arena…</p>
      )}

      {CONTRACTS_DEPLOYED && !isLoading && battles.length === 0 && (
        <section className="border-2 border-line bg-mat px-5 py-8 text-center">
          <p className="font-display text-3xl uppercase">No battles yet</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-dim">
            The contracts are live but no duel has opened. The first six seed
            battles — {SEED_BATTLES.map(([a, b]) => `${a} vs ${b}`).join(", ")} —
            open as soon as the keeper posts fresh prices.
          </p>
        </section>
      )}

      {featured && (
        <section aria-label="Featured battle">
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-dim">
            Main event
          </p>
          <Versus battle={featured} featured />
        </section>
      )}

      {open.length > 1 && (
        <section aria-label="More live battles" className="space-y-4">
          <h2 className="font-display text-3xl uppercase">More live battles</h2>
          {open.slice(1).map((b) => (
            <Versus key={b.id.toString()} battle={b} />
          ))}
        </section>
      )}

      {settled.length > 0 && (
        <section aria-label="Settled battles" className="space-y-4">
          <h2 className="font-display text-3xl uppercase">Settled</h2>
          {settled.map((b) => (
            <Versus key={b.id.toString()} battle={b} />
          ))}
        </section>
      )}

      <section className="border-2 border-line bg-mat p-5">
        <h2 className="font-display text-2xl uppercase">How a battle works</h2>
        <div className="mt-3 space-y-2 text-sm leading-relaxed text-dim">
          <p>
            <strong className="text-chalk">Vote.</strong> Connect a wallet,
            pick a side. One vote per wallet per battle — gasless when the
            paymaster is configured, otherwise a normal transaction.
          </p>
          <p>
            <strong className="text-chalk">Settle.</strong> After the bell,
            anyone can settle the battle. The winner is the stock with the
            larger price move since the battle opened.
          </p>
          <p>
            <strong className="text-chalk">Claim.</strong> Voters on the
            winning side claim a soulbound badge. Wins count toward the
            season leaderboard and the Season Champion badge.
          </p>
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link
            href="/propose"
            className="bg-volt px-4 py-2 text-sm font-bold text-canvas hover:brightness-110"
          >
            Propose a duel
          </Link>
          <Link
            href="/leaderboard"
            className="border-2 border-line px-4 py-2 text-sm font-bold hover:border-chalk"
          >
            See the leaders
          </Link>
        </div>
      </section>
    </div>
  );
}
