# StockClash

**Stocks don't get watched anymore. They get played.**

StockClash is a battle arena for tokenized stocks (B20) on Base. Two stocks
enter a weekly duel, users vote on-chain for a side, the winner is settled
from real price movement, and voters on the winning side claim a soulbound
badge. Seasons, a leaderboard, community-proposed duels, and challenge cards
turn it into a community ritual — not a one-off toy.

Built for the **Base Stocks Maxxing Builder Quest 2026**, track **Meme and
Community Economies**. Testnet only (Base Sepolia). No token. No money
moves anywhere in the product — voting is free apart from gas (gasless via
CDP Paymaster when configured), so this is a fan game, not a wager or a
prediction market.

- Live demo: _TBD after deploy (needs Mehmet's approval)_
- Contracts: `contracts/` (Foundry, Solidity)
- App: `app/` (Next.js + wagmi + OnchainKit)
- Keeper: `keeper/` (mirrors Base mainnet Chainlink prices to Sepolia)

## How it works

1. **Duel.** Season 1 opens with 6 duels: NVDA-TSLA, AAPL-MSFT,
   META-GOOGL, AMZN-NFLX, AMD-INTC, COIN-PLTR. Each duel lasts 7 days.
   A short 6-hour demo duel (NVDA-AAPL) shows settlement + badge claim
   before the weekly duels end.
2. **Vote.** One vote per wallet per duel, on-chain. Gasless when the CDP
   Paymaster is configured; otherwise a normal transaction.
3. **Settle.** Anyone can settle a duel after its end time. The winner is
   the stock with the larger percentage price change between duel start
   and end, read from keeper-posted prices.
4. **Badge.** Voters on the winning side claim a soulbound (non-transferable)
   ERC-721 badge. Wins accumulate per season; the season leader claims a
   Season Champion badge after the season ends.
5. **Community.** Anyone can propose a duel; the most-voted proposals
   become next week's battles. Every vote generates a shareable challenge
   card ("@friend, if you back TSLA, vote").

## Oracle design (read this — it is the honest part)

Chainlink Data Feeds for Coinbase tokenized stocks exist on **Base mainnet
only**. Verified 2026-12-08: Chainlink's reference data directory lists
exactly 11 feeds on Base Sepolia (ETH/USD, BTC/USD, LINK/USD, cbETH,
stables) and **zero equity feeds**; the docs page for Coinbase tokenized
equity feeds lists Base mainnet only. JPM and GS have no Chainlink feed on
Base at all, which is why the sixth duel is COIN-PLTR instead of JPM-GS.

So StockClash uses a transparent keeper mirror:

- `keeper/post-prices.mjs` reads the live Base mainnet Chainlink feed for
  each of the 12 stocks (read-only, no key) and posts the price to
  `PricePoster` on Base Sepolia, with the source address + timestamp.
- `PricePoster` only accepts posts from the registered keeper.
- `StockClash` enforces a **24h staleness guard** on every price it uses
  (battle creation and settlement). Equity feeds update on a 24h heartbeat
  and hold the last close on weekends/holidays, so a weekly duel measures
  Monday → Friday movement consistently for both sides.

This is a documented demo limitation, not a hidden dependency: the keeper
is a single trusted poster for the testnet demo. On mainnet the design
would read the Chainlink feeds directly (they are live there — verified
with `latestRoundData` reads on 2026-12-08: NVDA $133.30, TSLA $369.05).

## Jury criteria → evidence

The official rules say criteria are on the Quest page with equal weight
unless stated otherwise; the page text we could fetch lists no weights.
Press reports 50% traction / 25% product / 25% build-in-public. Either
way, here is the evidence per criterion:

| Criterion | Evidence in this repo |
|---|---|
| Traction (real on-chain use) | Every vote is an on-chain transaction; 6 seed duels live at launch; target 100+ unique voters; live counters in the app (total votes, unique voters, active duels) |
| Product quality | Working vote → settle → badge flow; real settlement from Chainlink prices; soulbound badges with on-chain metadata; polished mobile-first UI; Farcaster mini-app + frame |
| Build-in-public | Daily X posts with @buildonbase (see `x-posts.md`); public repo; also a candidate for the separate $6,000 build-in-public prize |
| Originality | No copy of any Showcase entry; saturated lanes (AI rebalance agents, baskets/vaults, meme launchpads, perps, copy-trading) were explicitly eliminated during research |
| Sponsor stack fit | B20 tokenized stocks + Chainlink + OnchainKit + CDP Paymaster + Farcaster — the full Base stack the quest rewards |
| Compliance | No money, no token, no prizes on-chain; not a prediction market; no trading offered to US users (no trading at all) |

## Quickstart (local)

```bash
# Contracts: build + test
cd contracts
forge build
forge test

# Keeper: dry run (reads mainnet feeds, sends nothing)
cd ../keeper
npm install
node post-prices.mjs --dry-run

# App
cd ../app
npm install
npm run dev
```

## Deploy (needs Mehmet's approval — do not run blindly)

```bash
cd contracts
# 1. Deploy (needs PRIVATE_KEY with Sepolia ETH; writes deployments/sepolia.json)
forge script script/Deploy.s.sol --rpc-url https://sepolia.base.org --broadcast
# 2. Keeper: set PRICE_POSTER_ADDRESS in keeper/.env, run once, then hourly
cd ../keeper && node post-prices.mjs
# 3. Seed battles (needs STOCKCLASH_ADDRESS)
cd ../contracts
STOCKCLASH_ADDRESS=0x... forge script script/SeedBattles.s.sol --rpc-url https://sepolia.base.org --broadcast
```

Simulated deploy gas (dry run, 2026-12-08): PricePoster ~503k, ClashBadge
~1.59M, StockClash ~2.03M, 12× registerStock ~1.19M, createSeason ~80k —
about 5.5M gas total for Deploy.s.sol, plus ~250k per seed battle. Base
Sepolia gas is testnet ETH from the faucet.

## Known limitations (honest)

- **Keeper trust:** testnet prices come from one keeper posting mainnet
  Chainlink values. Staleness guard + public source strings mitigate, but
  it is not decentralized. Mainnet deployment would read Chainlink directly.
- **Sybil:** one vote per wallet per duel; Farcaster-linked votes are
  marked verified. A determined user with many wallets can vote many
  times. Full Sybil resistance (e.g. Gitcoin Passport) is out of scope
  for the 4-day build and is documented, not hidden.
- **Weekend prices:** equity feeds hold Friday's close over the weekend,
  so duels ending on a weekend settle on Friday-close vs start-price
  movement. Both sides are measured identically.
- **Demo duel:** the 6-hour NVDA-AAPL duel exists only so settlement +
  badge claim can be demonstrated before submission; weekly duels are the
  real product.
- **Jury weights unverified:** see the table above.

## Docs

- `research-20261208.md` — rules verification, 30 ideas, scoring, v2 design
- `ARCHITECTURE.md` — system design, data flow, threat model
- `SECURITY.md` — security review, findings, residual risks
- `contracts/TEST_REPORT.md` — test results
- `DEMO_SCRIPT.md` — 2-minute demo plan (Day 4)
- `x-posts.md` — build-in-public post drafts (not posted yet)
