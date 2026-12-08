# StockClash — Architecture

## System overview

```
Base MAINNET (read-only)            Base SEPOLIA (this product)
┌───────────────────────┐           ┌──────────────────────────────────────┐
│ Chainlink Data Feeds  │           │ PricePoster (keeper-posted quotes)   │
│ NVDA/TSLA/... 8 dec   │──read──▶  │   postPrice(symbol, price, updatedAt)│
│ heartbeat 24h, 24/5   │  keeper   └──────────────┬───────────────────────┘
└───────────────────────┘           ┌──────────────▼───────────────────────┐
   (no key needed)                  │ StockClash                           │
                                    │  createBattle / vote / settle        │
                                    │  claimBadge / seasons / proposals    │
                                    └──────┬───────────────┬───────────────┘
                                           │ mint          │ read
                                    ┌──────▼───────┐  ┌────▼────────────┐
                                    │ ClashBadge   │  │ Next.js app     │
                                    │ soulbound    │  │ wagmi +         │
                                    │ ERC-721      │  │ OnchainKit +    │
                                    └──────────────┘  │ CDP Paymaster   │
                                                       │ Farcaster frame │
                                                       └─────────────────┘
```

## Contracts (`contracts/src/`)

| Contract | Role |
|---|---|
| `PricePoster.sol` | Keeper-posted price quotes (8 decimals) with source + timestamp. Only keeper/owner can post. `isFresh(symbol, maxAge)` view. |
| `StockClash.sol` | Core game: stocks registry, seasons, battles, votes, settlement, badge claims, proposals. Ownable + ReentrancyGuard. No payable functions, no funds. |
| `ClashBadge.sol` | Soulbound ERC-721 (transfers revert), on-chain base64 JSON metadata, minter = StockClash only. |

## Key flows

**Create battle (owner only).** Reads both start prices from PricePoster
(must be fresh ≤ 24h), stores them, sets `endTime = now + duration`
(1h–7d). Emits `BattleCreated`.

**Vote.** `vote(battleId, side)` — battle OPEN, `now < endTime`, side 1 or 2,
one vote per wallet per battle. Increments `votesA/votesB`.

**Settle (anyone).** After `endTime`: reads end prices from PricePoster
(fresh ≤ 24h), computes percentage change in basis points for each side,
winner = larger change, equal = draw (no badges). Stores end prices and
`settledAt`.

**Claim badge.** Winner-side voter calls `claimBadge(battleId)` once.
State (claimed flag, season wins, season leader) is updated BEFORE the
mint, then `ClashBadge.mint` is called. Wins feed the season leaderboard;
the leader claims the Season Champion badge after `finalizeSeason`.

**Proposals.** Anyone calls `proposeBattle(seasonId, stockA, stockB)`;
one vote per wallet per proposal. Owner creates battles from top proposals
via `createBattleFromProposal`.

## Data model (on-chain)

- Stock: `{symbol bytes32, mainnetFeed address, active bool}` — 12 stocks.
- Battle: `{seasonId, stockA, stockB, startPriceA/B, endPriceA/B, endTime,
  status, winner, votesA/B, settledAt}`.
- Season: `{name, endTime, finalized, champion, championClaimed}`.
- Proposal: `{seasonId, stockA, stockB, proposer, votes, executed}`.
- Badge: `{kind (winner/champion), battleId, seasonId, stockA/B, side}`.

## Off-chain components

- **Keeper** (`keeper/post-prices.mjs`, Node + viem): hourly mirror of
  mainnet Chainlink prices → Sepolia PricePoster. Skips re-posts when the
  on-chain quote is already the same price and < 1h old. `--dry-run`
  reads only.
- **App** (`app/`, Next.js): arena, battle detail, leaderboard, season,
  proposals, badges. Reads contracts via wagmi; writes via
  `useWriteContracts` with CDP Paymaster capabilities when
  `NEXT_PUBLIC_CDP_PAYMASTER_URL` is set, otherwise normal transactions.
  Farcaster frame + `/.well-known/farcaster.json`; OG images via `next/og`.
- **Deploy scripts** (`contracts/script/`): `Deploy.s.sol` (contracts +
  stocks + season), `SeedBattles.s.sol` (6 weekly + 1 demo battle, after
  keeper prices are fresh).

## Threat model (summary — see SECURITY.md)

- Keeper posts bad prices → mitigated by 24h staleness guard + public
  source strings + keeper is the deployer; residual risk accepted for the
  testnet demo, documented.
- Sybil voting → one vote per wallet; Farcaster-linked votes marked
  verified; full resistance out of scope, documented.
- Reentrancy on badge mint → state-before-mint + ReentrancyGuard.
- Front-running settle → settlement is deterministic from posted prices;
  no benefit to ordering.
- Owner centralization → owner creates battles/seasons; acceptable for a
  curated Season 1, documented; no funds at risk.

## Technology choices

- Solidity + Foundry (tests, fuzz, dry-run deploys), OpenZeppelin v5.4.0.
- Next.js + TypeScript + Tailwind + wagmi/viem + OnchainKit.
- Base Sepolia (free testnet, no disadvantage per quest rules).
- Everything free tier: no paid API, no paid infra.
