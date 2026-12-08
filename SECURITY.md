# StockClash — Security Review

Review date: 2026-12-08 (Day 1). Scope: `contracts/src/` — PricePoster,
StockClash, ClashBadge (OpenZeppelin v5.4.0, Foundry 1.10.1). Method:
manual review against the smart-contract-security-auditor checklist +
26 Foundry tests incl. a 256-run fuzz test on settlement math. No
third-party audit. This is a testnet demo; no funds ever flow through
these contracts.

## Properties verified by tests

- One vote per wallet per battle; invalid side / voting after end reverts.
- Battle creation requires fresh (≤ 24h) start prices for both stocks;
  bad duration (outside 1h–7d) and same-stock duels revert.
- Settlement requires end time reached + fresh end prices; equal
  percentage change draws; winner math fuzzed over ±50% moves.
- Badge claim only for winner-side voters, once; soulbound transfer
  reverts; only StockClash can mint.
- Season flow: finalize only after end; champion badge only for the
  recorded leader with wins > 0, once.
- Proposals: one vote per wallet; owner-only battle creation from proposals.
- PricePoster: only keeper/owner posts; non-positive prices rejected.

## Findings

### No high / medium findings in contract logic

- **No funds at risk.** There are no payable functions, no token, no
  prizes on-chain. The worst-case impact of a logic bug is a wrong badge
  or a stuck battle on testnet.
- **Reentrancy:** `claimBadge` updates all state (claimed flag, wins,
  leader) before calling `badge.mint`, and is `nonReentrant`. `settle`
  only reads views from PricePoster. No external calls with value.
- **Access control:** owner-only battle/season/stock management;
  keeper-only price posts; minter-only badge mint. Owner = deployer.
- **Oracle integrity:** prices come from keeper-posted mainnet Chainlink
  values with source + timestamp; 24h staleness guard on every use.
  See residual risk R1.
- **Precision:** 8-decimal prices; change computed as
  `(end - start) * 10_000 / start` in int256 — no overflow at realistic
  prices, no division by zero (start price must be > 0 to be posted).

## Residual risks (accepted, documented)

- **R1 — Keeper trust (testnet).** A malicious or buggy keeper could post
  wrong prices and tilt a settlement. Mitigations: keeper is the deployer,
  posts are public with source strings, 24h staleness guard, anyone can
  verify each post against the mainnet feed. Mainnet deployment would read
  Chainlink feeds directly and remove the keeper entirely.
- **R2 — Sybil voting.** One vote per wallet per duel does not stop a
  user with many wallets. Farcaster-linked votes are marked verified in
  the UI. Full Sybil resistance (Gitcoin Passport etc.) is out of scope
  for a 4-day build. Impact: leaderboard/bragging rights only — no money.
- **R3 — Weekend price freeze.** Equity feeds hold Friday's close over
  weekends, so a duel ending on a weekend settles on Friday-close
  movement. Both sides measured identically; documented in README.
- **R4 — Owner centralization.** The owner curates stocks, seasons and
  battles. Acceptable for a curated Season 1; no user funds are held, so
  the blast radius is a rigged demo, not a loss.
- **R5 — Paymaster abuse.** If CDP Paymaster sponsorship is enabled with
  a loose policy, anyone could drain the sponsor budget with votes. The
  policy must allowlist only the StockClash address + `vote` selector,
  with per-user and global caps (see app README). Testnet sponsorship is
  unlimited per CDP docs, mainnet bills cost + 7%.

## Out of scope

- Frontend, keeper server, and Farcaster account security are not covered
  by this review.
- No mainnet deployment has been performed or reviewed for production use.
