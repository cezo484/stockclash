# StockClash — Test Report

Date: 2026-12-08 (Day 1). Toolchain: Foundry 1.10.1, solc 0.8.38,
optimizer on, via-IR on. Command: `forge test`.

## Result: 26 / 26 passed, 0 failed

| Test | Result |
|---|---|
| testPosterOnlyKeeper | PASS |
| testPosterRejectsNonPositive | PASS |
| testPosterGetQuote | PASS |
| testCreateBattleSnapshotsPrices | PASS |
| testCreateBattleSameStockReverts | PASS |
| testCreateBattleBadDurationReverts | PASS |
| testCreateBattleStalePriceReverts | PASS |
| testVoteOncePerWallet | PASS |
| testVoteInvalidSideReverts | PASS |
| testVoteAfterEndReverts | PASS |
| testSettleWinnerA | PASS |
| testSettleWinnerBOnDownMove | PASS |
| testSettleDrawOnEqualChange | PASS |
| testSettleBeforeEndReverts | PASS |
| testSettleStalePriceReverts | PASS |
| testSettleTwiceReverts | PASS |
| testFuzzSettleMath (256 runs) | PASS |
| testClaimWinnerBadge | PASS |
| testClaimLoserReverts | PASS |
| testClaimTwiceReverts | PASS |
| testBadgeIsSoulbound | PASS |
| testBadgeOnlyMinter | PASS |
| testSeasonChampionFlow | PASS |
| testFinalizeSeasonTooEarlyReverts | PASS |
| testProposals | PASS |
| testProposeSameStockReverts | PASS |

## Notes

- The fuzz test randomizes both sides' percentage moves (-50%…+100%)
  and asserts the winner is the side with the larger change, or a draw
  on equality.
- Two test bugs were found and fixed during development (prank consumed
  by argument evaluation; owner passing the keeper-only check). Both were
  test-side, not contract-side; the contract code was unchanged.
- Deploy dry-run (`forge script script/Deploy.s.sol --rpc-url
  https://sepolia.base.org`, simulation only, dummy key, no broadcast):
  all 12 stock registrations + Season 1 creation simulated successfully.
  Gas: PricePoster ~503k, ClashBadge ~1.59M, StockClash ~2.03M,
  registerStock ~98–115k each, createSeason ~80k — ≈5.5M gas total.
  Simulated addresses were for the dummy key and were discarded.
- Slither/Echidna/Medusa were not run (not installed in this environment);
  the manual review in `../SECURITY.md` + the test suite above is the
  verification for this testnet demo. No mainnet use is intended.

## Keeper dry-run (2026-12-08)

`keeper/post-prices.mjs --dry-run` read all 12 Base mainnet Chainlink
feeds successfully and printed the prices it would post (sent nothing):
NVDA $133.30, TSLA $369.05, AAPL $349.69, MSFT $459.92, META $656.28,
GOOGL $289.21, AMZN $255.62, NFLX $59.06, AMD $444.50, INTC $57.12,
COIN $98.28, PLTR $179.33. Note: AAPL's feed was ~9–12h old at read time
(market-hours heartbeat) — still inside the 24h staleness guard.
