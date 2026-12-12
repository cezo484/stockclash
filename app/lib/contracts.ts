import { baseSepolia } from "wagmi/chains";
import { http, type Address } from "viem";
import stockClashAbiJson from "./abi/StockClash.json";
import clashBadgeAbiJson from "./abi/ClashBadge.json";
import pricePosterAbiJson from "./abi/PricePoster.json";
import type { Abi } from "viem";

export const stockClashAbi = stockClashAbiJson as unknown as Abi;
export const clashBadgeAbi = clashBadgeAbiJson as unknown as Abi;
export const pricePosterAbi = pricePosterAbiJson as unknown as Abi;

export const CHAIN = baseSepolia;
export const CHAIN_ID = 84532;
export const RPC_URL =
  process.env.NEXT_PUBLIC_RPC_URL || "https://sepolia.base.org";

function readAddress(...values: (string | undefined)[]): Address | undefined {
  for (const v of values) {
    if (v && /^0x[0-9a-fA-F]{40}$/.test(v)) return v as Address;
  }
  return undefined;
}

// Literal process.env references so Next.js inlines NEXT_PUBLIC_* at build time.
export const STOCKCLASH_ADDRESS = readAddress(
  process.env.NEXT_PUBLIC_STOCKCLASH_ADDRESS,
);
export const CLASHBADGE_ADDRESS = readAddress(
  process.env.NEXT_PUBLIC_CLASHBADGE_ADDRESS,
);
export const PRICEPOSTER_ADDRESS = readAddress(
  process.env.NEXT_PUBLIC_PRICEPOSTER_ADDRESS,
  // Alias: the brief spelled this PRICECOSTER.
  process.env.NEXT_PUBLIC_PRICECOSTER_ADDRESS,
);

export const DEPLOY_BLOCK = process.env.NEXT_PUBLIC_DEPLOY_BLOCK
  ? BigInt(process.env.NEXT_PUBLIC_DEPLOY_BLOCK)
  : BigInt(0);

export const PAYMASTER_URL =
  process.env.NEXT_PUBLIC_CDP_PAYMASTER_URL || undefined;

export const APP_URL =
  process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

/** True only when every contract address is configured. */
export const CONTRACTS_DEPLOYED = Boolean(
  STOCKCLASH_ADDRESS && CLASHBADGE_ADDRESS && PRICEPOSTER_ADDRESS,
);

export const SEASON_ID = BigInt(1);

/** Stocks registered by the deploy script (Deploy.s.sol). */
export const STOCKS = [
  "NVDA",
  "TSLA",
  "AAPL",
  "MSFT",
  "META",
  "GOOGL",
  "AMZN",
  "NFLX",
  "AMD",
  "INTC",
  "COIN",
  "PLTR",
] as const;

export const SEED_BATTLES: Array<[string, string]> = [
  ["NVDA", "TSLA"],
  ["AAPL", "MSFT"],
  ["META", "GOOGL"],
  ["AMZN", "NFLX"],
  ["AMD", "INTC"],
  ["COIN", "PLTR"],
];

export function symbolToBytes32(symbol: string): `0x${string}` {
  const hex = Buffer.from(symbol, "utf8").toString("hex");
  return (`0x${hex.padEnd(64, "0")}`) as `0x${string}`;
}

export function bytes32ToSymbol(value: `0x${string}` | string): string {
  const clean = value.startsWith("0x") ? value.slice(2) : value;
  const bytes = Buffer.from(clean, "hex");
  const nul = bytes.indexOf(0);
  return bytes.subarray(0, nul === -1 ? bytes.length : nul).toString("utf8");
}

/** Prices use 8 decimals (Chainlink equity feeds). */
export function formatPrice(price: bigint): string {
  const negative = price < BigInt(0);
  const abs = negative ? -price : price;
  const whole = abs / BigInt(100_000_000);
  const frac = abs % BigInt(100_000_000);
  const fracStr = frac.toString().padStart(8, "0").replace(/0+$/, "");
  return `${negative ? "-" : ""}$${whole.toString()}${fracStr ? `.${fracStr}` : ".00"}`;
}

/** Basis-point change between two 8-decimal prices, e.g. 250 = +2.50%. */
export function priceChangeBps(start: bigint, end: bigint): number {
  if (start === BigInt(0)) return 0;
  return Number(((end - start) * BigInt(10_000)) / start) / 100;
}

export function formatBps(bps: number): string {
  const sign = bps > 0 ? "+" : "";
  return `${sign}${bps.toFixed(2)}%`;
}

export function formatCountdown(endTime: bigint): string {
  const now = Math.floor(Date.now() / 1000);
  const left = Number(endTime) - now;
  if (left <= 0) return "Ended";
  const d = Math.floor(left / 86400);
  const h = Math.floor((left % 86400) / 3600);
  const m = Math.floor((left % 3600) / 60);
  const s = left % 60;
  if (d > 0) return `${d}d ${h}h ${m}m left`;
  if (h > 0) return `${h}h ${m}m ${s}s left`;
  return `${m}m ${s}s left`;
}

export function shortAddress(addr: string): string {
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

export const transport = http(RPC_URL);
