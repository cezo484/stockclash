export const dynamic = "force-static";

import { ImageResponse } from "next/og";
import { createPublicClient, http } from "viem";
import { baseSepolia } from "viem/chains";
import {
  RPC_URL,
  STOCKCLASH_ADDRESS,
} from "@/lib/contracts";
import stockClashAbi from "@/lib/abi/StockClash.json";
import type { Abi } from "viem";

/**
 * Shareable duel card: /api/og?battle=3 renders "NVDA vs TSLA" as a
 * 1200×630 image for X / Farcaster frames. Falls back to a plain StockClash
 * card when the battle id is missing or contracts are not deployed.
 */
export async function GET(req: Request) {
  const battleId =
    process.env.STATIC_EXPORT === "1"
      ? null
      : new URL(req.url).searchParams.get("battle");

  let left = "NVDA";
  let right = "TSLA";
  let votes = "";
  let live = false;

  if (battleId && STOCKCLASH_ADDRESS) {
    try {
      const client = createPublicClient({
        chain: baseSepolia,
        transport: http(RPC_URL),
      });
      const b = (await client.readContract({
        address: STOCKCLASH_ADDRESS,
        abi: stockClashAbi as unknown as Abi,
        functionName: "getBattle",
        args: [BigInt(battleId)],
      })) as unknown as Record<string, unknown>;
      const toSym = (v: string) =>
        Buffer.from(v.slice(2), "hex").toString("utf8").replace(/\0.*$/, "");
      left = toSym(b.stockA as string);
      right = toSym(b.stockB as string);
      votes = `${(b.votesA as bigint).toString()} – ${(b.votesB as bigint).toString()} votes`;
      live = b.status === 0;
    } catch {
      // Fall through to the default card.
    }
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: "#0A0A0F",
          color: "#F2EFE6",
          fontFamily: "sans-serif",
          padding: 56,
        }}
      >
        <div style={{ display: "flex", fontSize: 28, fontWeight: 800, letterSpacing: 4, color: "#D7FF3E" }}>
          STOCKCLASH
        </div>
        <div style={{ display: "flex", flex: 1, alignItems: "center", gap: 24 }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: 120, fontWeight: 900, lineHeight: 1, color: "#D7FF3E" }}>{left}</span>
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 110,
              height: 110,
              borderRadius: 999,
              border: "4px solid #F2EFE6",
              fontSize: 44,
              fontWeight: 900,
            }}
          >
            VS
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: 120, fontWeight: 900, lineHeight: 1, color: "#FF4A2D" }}>{right}</span>
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 28, color: "#9A978C" }}>
          <span>{live ? "Live battle — vote on-chain" : "StockClash · Base Sepolia"}</span>
          <span>{votes || "Pick a side. Take the badge."}</span>
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
