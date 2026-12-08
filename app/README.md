# StockClash — Frontend

Next.js (App Router) + TypeScript + Tailwind v4 + wagmi/viem +
@coinbase/onchainkit. Base Sepolia (chain 84532). Meme track, Base Stocks
Maxxing Builder Quest 2026.

Design: boxing arena × stock-exchange hall — dark canvas, volt vs blood
corners, Anton poster type. See [DESIGN.md](./DESIGN.md).

## Run it

```bash
cd ~/workspace/base-stocks-maxxing/app
cp .env.example .env.local   # fill in the deploy addresses
npm install
npm run dev                  # http://localhost:3000
npm run build                # production build, must pass clean
```

## Configuration

| Variable | What it is |
|---|---|
| `NEXT_PUBLIC_STOCKCLASH_ADDRESS` | StockClash on Base Sepolia |
| `NEXT_PUBLIC_CLASHBADGE_ADDRESS` | ClashBadge on Base Sepolia |
| `NEXT_PUBLIC_PRICEPOSTER_ADDRESS` | PricePoster on Base Sepolia (`NEXT_PUBLIC_PRICECOSTER_ADDRESS` also accepted as an alias) |
| `NEXT_PUBLIC_RPC_URL` | Default `https://sepolia.base.org`; `http://127.0.0.1:8545` for local anvil |
| `NEXT_PUBLIC_DEPLOY_BLOCK` | Optional: first block to scan for badge/vote events |
| `NEXT_PUBLIC_CDP_PAYMASTER_URL` | Optional: CDP Paymaster URL for gasless votes |
| `NEXT_PUBLIC_ONCHAINKIT_API_KEY` | Optional: OnchainKit API key |
| `NEXT_PUBLIC_APP_URL` | Public URL, used for share links and frame images |

**No addresses yet = no fake data.** Until the three addresses are set, every
page shows a "contracts not deployed yet" state. Nothing is invented.

## Pages

- `/` — Arena: featured live duel, more live duels, settled duels, live
  prices (PricePoster `getQuote`, 8 decimals), vote counts, countdowns.
- `/battle/[id]` — Vote (side 1 = A, 2 = B, one per wallet), settle (anyone
  can call it after the bell), claim badge, challenge card with a share link.
- `/leaderboard` — Season leader (`seasonLeader` / `seasonLeaderWins`) plus
  wins per voter, counted from on-chain `BadgeClaimed` events.
- `/propose` — Propose a duel (`proposeBattle`) and vote on proposals
  (`voteProposal`); most-voted proposals become real battles.
- `/badges` — My badges. ClashBadge is **not** ERC721Enumerable, so the list
  is built from `BadgeMinted` events via viem `getLogs`, then `badges(tokenId)`
  per token.
- `/season` — Season 1: status, leader, your wins, `finalizeSeason` and
  `claimSeasonBadge` (champion only).

## Gasless voting

`lib/hooks.ts` → `useClashWrite`: when `NEXT_PUBLIC_CDP_PAYMASTER_URL` is
set, votes go through wagmi `useSendCalls` (EIP-5792) with the
`paymasterService` capability. If the wallet does not support it, the hook
falls back to a normal transaction (user pays gas) and reports the error.
Setting up the CDP project and paymaster URL is Mehmet's step — the app only
reads the URL.

## Farcaster mini-app

- `public/.well-known/farcaster.json` — template. Replace the
  `accountAssociation` (header/payload/signature) with the values from the
  Farcaster manifest tool and all `example.com` URLs with the real app URL.
- `fc:frame` meta tags in `app/layout.tsx`; shareable duel card at
  `/api/og?battle=ID` (1200×630, rendered with `next/og`), also used as the
  Open Graph image. Share links are `/battle/ID`.

## Money

None. There is no purchase or payment UI anywhere in this app. Votes are
free apart from gas (or gasless via the paymaster).

## Local end-to-end test (anvil only)

No testnet/mainnet deploy, no wallet, no spending. The flow below runs
against a local anvil chain:

```bash
# terminal 1
export PATH="$HOME/.foundry/bin:$PATH"
anvil
# terminal 2 — deploy + full flow (vote -> settle -> claim -> leader)
bash ../e2e-local.sh
```

Then point the app at anvil with `.env.local` (`NEXT_PUBLIC_RPC_URL`,
the three addresses printed by the script) and check the arena renders the
local battle. `verify-anvil.mjs` re-checks the app's own read paths
(`getLogs` for badges/leaderboard + `getBattle`) against anvil:

```bash
set -a; source .env.local; set +a
node verify-anvil.mjs   # expect: VERIFY PASS
```
