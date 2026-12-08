// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test, console} from "forge-std/Test.sol";
import {PricePoster} from "../src/PricePoster.sol";
import {ClashBadge} from "../src/ClashBadge.sol";
import {StockClash} from "../src/StockClash.sol";

contract StockClashTest is Test {
    PricePoster poster;
    ClashBadge badge;
    StockClash clash;

    address owner = address(this);
    address keeper = makeAddr("keeper");
    address alice = makeAddr("alice");
    address bob = makeAddr("bob");
    address carol = makeAddr("carol");

    uint8 sideA;
    uint8 sideB;

    bytes32 constant NVDA = bytes32("NVDA");
    bytes32 constant TSLA = bytes32("TSLA");
    bytes32 constant AAPL = bytes32("AAPL");

    // 8-decimal prices, as Chainlink equity feeds report them.
    int256 constant NVDA_START = 133_30000000; // $133.30
    int256 constant TSLA_START = 369_05000000; // $369.05
    int256 constant AAPL_START = 250_00000000; // $250.00

    function setUp() public {
        poster = new PricePoster(keeper);
        badge = new ClashBadge(owner);
        clash = new StockClash(address(poster), address(badge));
        badge.setMinter(address(clash));

        clash.registerStock(NVDA, 0x04689a41629776563E6822F76f2e57D148d28513);
        clash.registerStock(TSLA, 0xFaf869185383a24F8cb00e27BdA6b63B9905DCb4);
        clash.registerStock(AAPL, 0x787f13dEa48Db0897CbCDD985de77809D837F988);

        vm.prank(keeper);
        poster.postPrice(NVDA, NVDA_START, block.timestamp, "test");
        vm.prank(keeper);
        poster.postPrice(TSLA, TSLA_START, block.timestamp, "test");
        vm.prank(keeper);
        poster.postPrice(AAPL, AAPL_START, block.timestamp, "test");

        clash.createSeason("Season 1", block.timestamp + 7 days);

        sideA = 1; // SIDE_A
        sideB = 2; // SIDE_B
    }

    function _battle() internal returns (uint256 id) {
        id = clash.createBattle(1, NVDA, TSLA, 7 days);
    }

    // ---- PricePoster ----

    function testPosterOnlyKeeper() public {
        vm.prank(alice); // neither keeper nor owner
        vm.expectRevert(PricePoster.NotKeeper.selector);
        poster.postPrice(NVDA, 100, block.timestamp, "x");
    }

    function testPosterRejectsNonPositive() public {
        vm.prank(keeper);
        vm.expectRevert(PricePoster.InvalidPrice.selector);
        poster.postPrice(NVDA, 0, block.timestamp, "x");
    }

    function testPosterGetQuote() public view {
        (int256 p, uint256 t, string memory s) = poster.getQuote(NVDA);
        assertEq(p, NVDA_START);
        assertEq(t, block.timestamp);
        assertEq(s, "test");
    }

    // ---- battle creation ----

    function testCreateBattleSnapshotsPrices() public {
        uint256 id = _battle();
        StockClash.Battle memory b = clash.getBattle(id);
        assertEq(b.startPriceA, NVDA_START);
        assertEq(b.startPriceB, TSLA_START);
        assertEq(uint256(b.status), uint256(clash.STATUS_OPEN()));
        assertEq(b.endTime, block.timestamp + 7 days);
    }

    function testCreateBattleSameStockReverts() public {
        vm.expectRevert(StockClash.SameStock.selector);
        clash.createBattle(1, NVDA, NVDA, 7 days);
    }

    function testCreateBattleBadDurationReverts() public {
        vm.expectRevert(StockClash.BadDuration.selector);
        clash.createBattle(1, NVDA, TSLA, 30 minutes);
        vm.expectRevert(StockClash.BadDuration.selector);
        clash.createBattle(1, NVDA, TSLA, 8 days);
    }

    function testCreateBattleStalePriceReverts() public {
        vm.warp(block.timestamp + 25 hours); // keeper prices now stale
        vm.expectRevert(abi.encodeWithSelector(StockClash.StalePrice.selector, NVDA));
        clash.createBattle(1, NVDA, TSLA, 7 days);
    }

    // ---- voting ----

    function testVoteOncePerWallet() public {
        uint256 id = _battle();
        vm.prank(alice);
        clash.vote(id, sideA);
        StockClash.Battle memory b = clash.getBattle(id);
        assertEq(b.votesA, 1);
        vm.prank(alice);
        vm.expectRevert(StockClash.AlreadyVoted.selector);
        clash.vote(id, sideB);
    }

    function testVoteInvalidSideReverts() public {
        uint256 id = _battle();
        vm.prank(alice);
        vm.expectRevert(StockClash.InvalidSide.selector);
        clash.vote(id, 3);
    }

    function testVoteAfterEndReverts() public {
        uint256 id = _battle();
        vm.warp(block.timestamp + 7 days + 1);
        vm.prank(alice);
        vm.expectRevert(StockClash.VotingClosed.selector);
        clash.vote(id, sideA);
    }

    // ---- settlement ----

    function _settleWith(int256 endA, int256 endB) internal returns (uint256 id) {
        id = _battle();
        vm.prank(alice);
        clash.vote(id, sideA);
        vm.prank(bob);
        clash.vote(id, sideB);
        vm.warp(block.timestamp + 7 days + 1);
        vm.prank(keeper);
        poster.postPrice(NVDA, endA, block.timestamp, "test");
        vm.prank(keeper);
        poster.postPrice(TSLA, endB, block.timestamp, "test");
        clash.settle(id);
    }

    function testSettleWinnerA() public {
        // NVDA +10%, TSLA +5% -> A wins
        uint256 id = _settleWith(NVDA_START * 110 / 100, TSLA_START * 105 / 100);
        StockClash.Battle memory b = clash.getBattle(id);
        assertEq(uint256(b.status), uint256(clash.STATUS_SETTLED()));
        assertEq(uint256(b.winner), uint256(sideA));
    }

    function testSettleWinnerBOnDownMove() public {
        // NVDA -5%, TSLA -1% -> B wins (smaller loss)
        uint256 id = _settleWith(NVDA_START * 95 / 100, TSLA_START * 99 / 100);
        StockClash.Battle memory b = clash.getBattle(id);
        assertEq(uint256(b.winner), uint256(sideB));
    }

    function testSettleDrawOnEqualChange() public {
        uint256 id = _settleWith(NVDA_START * 110 / 100, TSLA_START * 110 / 100);
        StockClash.Battle memory b = clash.getBattle(id);
        assertEq(uint256(b.status), uint256(clash.STATUS_DRAW()));
        assertEq(uint256(b.winner), 0);
    }

    function testSettleBeforeEndReverts() public {
        uint256 id = _battle();
        vm.expectRevert(StockClash.NotEnded.selector);
        clash.settle(id);
    }

    function testSettleStalePriceReverts() public {
        uint256 id = _battle();
        vm.warp(block.timestamp + 7 days + 1);
        // keeper prices are now >24h old, no re-post
        vm.expectRevert(abi.encodeWithSelector(StockClash.StalePrice.selector, NVDA));
        clash.settle(id);
    }

    function testSettleTwiceReverts() public {
        uint256 id = _settleWith(NVDA_START * 110 / 100, TSLA_START * 105 / 100);
        vm.expectRevert(StockClash.AlreadySettled.selector);
        clash.settle(id);
    }

    /// @notice Fuzz the winner math: the winner must be the side with the
    /// larger percentage change, ties must draw.
    function testFuzzSettleMath(int256 pctA, int256 pctB) public {
        pctA = int256(bound(pctA, -50, 100));
        pctB = int256(bound(pctB, -50, 100));
        int256 endA = NVDA_START * (100 + pctA) / 100;
        int256 endB = TSLA_START * (100 + pctB) / 100;
        uint256 id = _settleWith(endA, endB);
        StockClash.Battle memory b = clash.getBattle(id);
        if (pctA == pctB) {
            assertEq(uint256(b.status), uint256(clash.STATUS_DRAW()));
        } else if (pctA > pctB) {
            assertEq(uint256(b.winner), uint256(sideA));
        } else {
            assertEq(uint256(b.winner), uint256(sideB));
        }
    }

    // ---- badges ----

    function testClaimWinnerBadge() public {
        uint256 id = _settleWith(NVDA_START * 110 / 100, TSLA_START * 105 / 100);
        vm.prank(alice); // alice voted A (winner)
        uint256 tokenId = clash.claimBadge(id);
        assertEq(badge.ownerOf(tokenId), alice);
        assertEq(clash.seasonWins(1, alice), 1);
        assertEq(clash.seasonLeader(1), alice);
    }

    function testClaimLoserReverts() public {
        uint256 id = _settleWith(NVDA_START * 110 / 100, TSLA_START * 105 / 100);
        vm.prank(bob); // bob voted B (loser)
        vm.expectRevert(StockClash.NotWinner.selector);
        clash.claimBadge(id);
    }

    function testClaimTwiceReverts() public {
        uint256 id = _settleWith(NVDA_START * 110 / 100, TSLA_START * 105 / 100);
        vm.prank(alice);
        clash.claimBadge(id);
        vm.prank(alice);
        vm.expectRevert(StockClash.AlreadyClaimed.selector);
        clash.claimBadge(id);
    }

    function testBadgeIsSoulbound() public {
        uint256 id = _settleWith(NVDA_START * 110 / 100, TSLA_START * 105 / 100);
        vm.prank(alice);
        uint256 tokenId = clash.claimBadge(id);
        vm.prank(alice);
        vm.expectRevert(ClashBadge.Soulbound.selector);
        badge.transferFrom(alice, bob, tokenId);
    }

    function testBadgeOnlyMinter() public {
        vm.expectRevert(ClashBadge.NotMinter.selector);
        badge.mint(alice, 1, 1, 1, NVDA, TSLA, 1);
    }

    // ---- seasons ----

    function testSeasonChampionFlow() public {
        // alice wins 2 battles, bob wins 1 -> alice is champion
        uint256 id1 = _settleWith(NVDA_START * 110 / 100, TSLA_START * 105 / 100);
        vm.prank(alice);
        clash.claimBadge(id1);
        // second battle, same winner side A; alice votes A again, bob B.
        // AAPL quote from setUp is 7 days old now -> re-post it fresh first.
        vm.prank(keeper);
        poster.postPrice(AAPL, AAPL_START, block.timestamp, "test");
        uint256 id2 = clash.createBattle(1, NVDA, AAPL, 7 days);
        vm.prank(alice);
        clash.vote(id2, sideA);
        vm.prank(bob);
        clash.vote(id2, sideB);
        vm.warp(block.timestamp + 7 days + 1);
        vm.prank(keeper);
        poster.postPrice(NVDA, NVDA_START * 120 / 100, block.timestamp, "test");
        vm.prank(keeper);
        poster.postPrice(AAPL, AAPL_START * 101 / 100, block.timestamp, "test");
        clash.settle(id2);
        vm.prank(alice);
        clash.claimBadge(id2);

        assertEq(clash.seasonWins(1, alice), 2);
        assertEq(clash.seasonLeader(1), alice);

        vm.warp(block.timestamp + 1); // season endTime passed long ago (created +7d, warped +14d)
        clash.finalizeSeason(1);
        (,,, address champion,) = clash.seasons(1);
        assertEq(champion, alice);

        vm.prank(alice);
        clash.claimSeasonBadge(1);
        assertEq(badge.balanceOf(alice), 3); // 2 winner badges + 1 champion badge

        vm.prank(bob);
        vm.expectRevert(StockClash.NotChampion.selector);
        clash.claimSeasonBadge(1);
    }

    function testFinalizeSeasonTooEarlyReverts() public {
        vm.expectRevert(StockClash.SeasonNotEnded.selector);
        clash.finalizeSeason(1);
    }

    // ---- proposals ----

    function testProposals() public {
        uint256 pid = clash.proposeBattle(1, NVDA, AAPL);
        vm.prank(alice);
        clash.voteProposal(pid);
        vm.prank(bob);
        clash.voteProposal(pid);
        vm.prank(alice);
        vm.expectRevert(StockClash.AlreadyVoted.selector);
        clash.voteProposal(pid);
        (,,,, uint256 votes, bool executed) = clash.proposals(pid);
        assertEq(votes, 2);
        assertFalse(executed);

        uint256 battleId = clash.createBattleFromProposal(pid, 7 days);
        (,,,,, bool executedAfter) = clash.proposals(pid);
        assertTrue(executedAfter);
        assertEq(battleId, 1);
    }

    function testProposeSameStockReverts() public {
        vm.expectRevert(StockClash.SameStock.selector);
        clash.proposeBattle(1, NVDA, NVDA);
    }
}
