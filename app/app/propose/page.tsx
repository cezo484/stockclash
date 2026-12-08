"use client";

import { useState } from "react";
import { useAccount } from "wagmi";
import { SEASON_ID, STOCKS } from "@/lib/contracts";
import { useClashWrite, useProposals, useStocks } from "@/lib/hooks";
import { shortAddress, symbolToBytes32 } from "@/lib/contracts";
import NotDeployed from "@/components/NotDeployed";

export default function ProposePage() {
  const { isConnected } = useAccount();
  const registered = useStocks();
  const options = registered.length > 0 ? registered : [...STOCKS];
  const [stockA, setStockA] = useState("NVDA");
  const [stockB, setStockB] = useState("TSLA");
  const { proposals, isLoading, refetch } = useProposals();
  const { write, isPending, error } = useClashWrite();
  const [done, setDone] = useState("");

  async function propose() {
    if (stockA === stockB) return;
    setDone("");
    await write("proposeBattle", [
      SEASON_ID,
      symbolToBytes32(stockA),
      symbolToBytes32(stockB),
    ]);
    setDone(`Proposed ${stockA} vs ${stockB}.`);
    refetch();
  }

  async function voteProposal(id: bigint) {
    await write("voteProposal", [id]);
    refetch();
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-5xl uppercase leading-none sm:text-6xl">
          Propose a duel
        </h1>
        <p className="mt-3 max-w-xl text-base leading-relaxed text-dim">
          The community picks next week&rsquo;s battles. Propose any two
          stocks, and the proposals with the most votes become real duels.
        </p>
      </header>

      <NotDeployed />

      <section className="border-2 border-line bg-mat p-5">
        <h2 className="font-display text-2xl uppercase">New proposal</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-bold uppercase tracking-wider text-dim">
            Stock A
            <select
              value={stockA}
              onChange={(e) => setStockA(e.target.value)}
              className="mt-1 w-full border-2 border-line bg-canvas px-3 py-2 text-sm text-chalk"
            >
              {options.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-bold uppercase tracking-wider text-dim">
            Stock B
            <select
              value={stockB}
              onChange={(e) => setStockB(e.target.value)}
              className="mt-1 w-full border-2 border-line bg-canvas px-3 py-2 text-sm text-chalk"
            >
              {options.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
        </div>
        {stockA === stockB && (
          <p className="mt-2 text-sm text-blood">
            Pick two different stocks.
          </p>
        )}
        <button
          type="button"
          disabled={!isConnected || isPending || stockA === stockB}
          onClick={propose}
          className="mt-4 bg-volt px-4 py-2 text-sm font-bold text-canvas hover:brightness-110 disabled:opacity-50"
        >
          {isConnected ? "Propose this duel" : "Connect a wallet to propose"}
        </button>
        {done && <p className="mt-2 text-sm text-volt">{done}</p>}
        {error && (
          <p className="mt-2 text-sm text-blood">
            Transaction failed: {error.message.slice(0, 200)}
          </p>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-3xl uppercase">Proposals</h2>
        {isLoading && <p className="text-dim">Loading proposals…</p>}
        {!isLoading && proposals.length === 0 && (
          <p className="border-2 border-line bg-mat p-5 text-sm text-dim">
            No proposals yet. Be the first to put a duel on the board.
          </p>
        )}
        {proposals.map((p) => (
          <div
            key={p.id.toString()}
            className="flex flex-wrap items-center gap-4 border-2 border-line bg-mat px-4 py-3"
          >
            <p className="font-display text-2xl uppercase flex-1">
              {p.stockA} <span className="text-volt">vs</span> {p.stockB}
            </p>
            <span className="text-sm text-dim">
              {p.votes.toString()} votes · by {shortAddress(p.proposer)}
              {p.executed ? " · now a real battle" : ""}
            </span>
            <button
              type="button"
              disabled={!isConnected || isPending || p.iVoted || p.executed}
              onClick={() => voteProposal(p.id)}
              className="border-2 border-volt px-3 py-1.5 text-sm font-bold text-volt hover:bg-volt hover:text-canvas disabled:opacity-40"
            >
              {p.iVoted ? "Voted" : "Vote for this duel"}
            </button>
          </div>
        ))}
      </section>
    </div>
  );
}
