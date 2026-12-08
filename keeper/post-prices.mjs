// StockClash keeper: reads live Base MAINNET Chainlink equity feeds and
// posts them to PricePoster on Base Sepolia.
//
// Why a keeper exists at all: Chainlink Data Feeds for Coinbase tokenized
// stocks (B20) exist on Base mainnet only. The reference data directory
// lists exactly 11 feeds on Base Sepolia (ETH/USD, BTC/USD, LINK/USD,
// cbETH, stables) and ZERO equity feeds (verified 2026-12-08). So the
// keeper mirrors mainnet prices onto Sepolia, with source + timestamp.
// StockClash enforces a 24h staleness guard on every posted price.
//
// Usage:
//   npm install            (installs viem)
//   cp .env.example .env   (set KEEPER_PRIVATE_KEY, PRICE_POSTER_ADDRESS)
//   node post-prices.mjs            (post all 12 feeds once)
//   node post-prices.mjs --dry-run (read mainnet feeds, print what would
//                                    be posted, send nothing)
//   Run hourly via cron while battles are live. The deployer is the initial
//   keeper; transfer keepership with PricePoster.setKeeper() when needed.
//
// NEVER commit .env. The keeper key holds only Sepolia testnet ETH.
import { createPublicClient, createWalletClient, http, parseAbi } from "viem";
import { base, baseSepolia } from "viem/chains";
import { privateKeyToAccount } from "viem/accounts";
import "dotenv/config";

const POSTER_ABI = parseAbi([
  "function postPrice(bytes32 symbol, int256 price, uint256 updatedAt, string source)",
  "function getQuote(bytes32 symbol) view returns (int256 price, uint256 updatedAt, string source)",
  "function keeper() view returns (address)",
]);

const FEED_ABI = parseAbi([
  "function latestRoundData() view returns (uint80 roundId, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound)",
]);

// Base mainnet Chainlink feed proxies — verified 2026-12-08 via the
// Chainlink reference data directory + live latestRoundData reads.
// JPM and GS have NO Chainlink feed on Base, so they are not dueled.
const FEEDS = [
  ["NVDA", "0x04689a41629776563E6822F76f2e57D148d28513"],
  ["TSLA", "0xFaf869185383a24F8cb00e27BdA6b63B9905DCb4"],
  ["AAPL", "0x787f13dEa48Db0897CbCDD985de77809D837F988"],
  ["MSFT", "0xeB10A6c9aa7E537aEd766C08c35Dae35B321b18c"],
  ["META", "0x6526aE6797A76123638b863AeE4dD27Ba4E4b27D"],
  ["GOOGL", "0x5bF49E0ffA937CE2FfF033c739aD7C634c4D34F2"],
  ["AMZN", "0x06A8E4b3aBB3B7543d8396FB2B763d22820cB295"],
  ["NFLX", "0x47B87f45bD4b579c39384BfDEc9B22aF43946E23"],
  ["AMD", "0xCF5fc199F6Fd382c06268Eb68205C134E533baF1"],
  ["INTC", "0xAB657C39bac0D5886250D70849e2E3E008F2EECB"],
  ["COIN", "0x408e44f504A7371a345F03a73dDC96A4b48e8aa7"],
  ["PLTR", "0xe4A7ae370fbaed5B05F9bA1af56D2B5E10c8A0a5"],
];

const symbolToBytes32 = (s) => {
  const hex = Buffer.from(s, "ascii").toString("hex").padEnd(64, "0");
  return `0x${hex}`;
};

const mainnet = createPublicClient({ chain: base, transport: http("https://mainnet.base.org") });
const sepolia = createPublicClient({ chain: baseSepolia, transport: http("https://sepolia.base.org") });

const dryRun = process.argv.includes("--dry-run");

async function main() {
  const posterAddress = process.env.PRICE_POSTER_ADDRESS;
  if (!posterAddress && !dryRun) throw new Error("PRICE_POSTER_ADDRESS is not set (see .env.example)");

  let wallet = null;
  if (!dryRun) {
    const key = process.env.KEEPER_PRIVATE_KEY;
    if (!key) throw new Error("KEEPER_PRIVATE_KEY is not set (see .env.example)");
    const account = privateKeyToAccount(key.startsWith("0x") ? key : `0x${key}`);
    wallet = createWalletClient({ account, chain: baseSepolia, transport: http("https://sepolia.base.org") });
    const keeper = await sepolia.readContract({
      address: posterAddress,
      abi: POSTER_ABI,
      functionName: "keeper",
    });
    if (keeper.toLowerCase() !== account.address.toLowerCase()) {
      throw new Error(`Keeper key ${account.address} is not the registered keeper ${keeper}`);
    }
  }

  for (const [symbol, feed] of FEEDS) {
    const [, answer, , updatedAt] = await mainnet.readContract({
      address: feed,
      abi: FEED_ABI,
      functionName: "latestRoundData",
    });
    if (answer <= 0n) {
      console.log(`${symbol}: feed returned non-positive price, skipping`);
      continue;
    }
    const source = `chainlink:base-mainnet:${feed.toLowerCase()}`;
    if (dryRun) {
      const usd = Number(answer) / 1e8;
      console.log(`${symbol}: $${usd.toFixed(2)} (updatedAt ${new Date(Number(updatedAt) * 1000).toISOString()}) — would post`);
      continue;
    }
    // Skip if the on-chain quote is already this exact price and fresh.
    try {
      const [onChainPrice, onChainUpdatedAt] = await sepolia.readContract({
        address: posterAddress,
        abi: POSTER_ABI,
        functionName: "getQuote",
        args: [symbolToBytes32(symbol)],
      });
      if (onChainPrice === answer && Date.now() / 1000 - Number(onChainUpdatedAt) < 3600) {
        console.log(`${symbol}: already fresh on-chain, skipping`);
        continue;
      }
    } catch {
      // No quote yet — post it.
    }
    const hash = await wallet.writeContract({
      address: posterAddress,
      abi: POSTER_ABI,
      functionName: "postPrice",
      args: [symbolToBytes32(symbol), answer, updatedAt, source],
    });
    console.log(`${symbol}: posted $${(Number(answer) / 1e8).toFixed(2)} tx ${hash}`);
  }
  console.log("keeper run done");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
