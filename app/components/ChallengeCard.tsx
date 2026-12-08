"use client";

import { useState } from "react";
import { APP_URL } from "@/lib/contracts";
import type { Battle } from "@/lib/hooks";

/**
 * Challenge card (research §10.2D): after voting, the voter gets a card
 * that calls a friend into the duel by name. One share link per battle.
 */
export default function ChallengeCard({ battle }: { battle: Battle }) {
  const [copied, setCopied] = useState(false);
  const [name, setName] = useState("");
  const url = `${APP_URL}/battle/${battle.id}`;
  const text = name.trim()
    ? `${name.trim()}, ${battle.stockA} or ${battle.stockB}? Pick a side in StockClash battle #${battle.id} — vote and take the badge.`
    : `${battle.stockA} vs ${battle.stockB} — pick a side in StockClash battle #${battle.id} and take the winner badge.`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${text} ${url}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section className="border-2 border-line bg-mat p-5">
      <h2 className="font-display text-2xl uppercase">Challenge a friend</h2>
      <p className="mt-1 text-sm text-dim">
        Every vote makes a new invite. Name someone, copy the card, post it
        where they will see it.
      </p>
      <label className="mt-4 block text-xs font-bold uppercase tracking-wider text-dim">
        Friend&rsquo;s name or handle
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="@friend"
          className="mt-1 w-full border-2 border-line bg-canvas px-3 py-2 text-sm text-chalk placeholder:text-dim"
        />
      </label>
      <p className="mt-4 border-2 border-dashed border-line bg-canvas p-3 text-sm leading-relaxed">
        {text}
        <span className="mt-1 block font-mono text-xs text-baseblue">{url}</span>
      </p>
      <div className="mt-4 flex gap-3">
        <button
          type="button"
          onClick={copy}
          className="bg-volt px-4 py-2 text-sm font-bold text-canvas hover:brightness-110"
        >
          {copied ? "Copied" : "Copy challenge"}
        </button>
        <a
          href={`https://x.com/intent/post?text=${encodeURIComponent(`${text} ${url}`)}`}
          target="_blank"
          rel="noreferrer"
          className="border-2 border-line px-4 py-2 text-sm font-bold hover:border-chalk"
        >
          Post on X
        </a>
        <a
          href={`https://warpcast.com/~/compose?text=${encodeURIComponent(`${text} ${url}`)}`}
          target="_blank"
          rel="noreferrer"
          className="border-2 border-line px-4 py-2 text-sm font-bold hover:border-chalk"
        >
          Cast it
        </a>
      </div>
    </section>
  );
}
