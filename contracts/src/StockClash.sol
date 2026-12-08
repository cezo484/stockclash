// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {PricePoster} from "./PricePoster.sol";
import {ClashBadge} from "./ClashBadge.sol";

/// @title StockClash
/// @notice Battle arena for tokenized stocks (B20). Two stocks duel, users
/// vote on-chain for a side, the winner is settled from price movement
/// (Chainlink mainnet feeds, keeper-posted to Base Sepolia via PricePoster),
/// and voters on the winning side claim a soulbound badge. Weekly seasons
/// with a champion badge, plus community-proposed duels.
/// @dev NO money flows through this contract. No token, no payments, no
/// prizes on-chain. Voting is free apart from gas (gasless via CDP Paymaster
/// on the frontend when configured). This keeps the product outside
/// prediction-market / gambling rules: it is a fan game, not a wager.
contract StockClash is Ownable, ReentrancyGuard {
    uint256 public constant MAX_PRICE_AGE = 24 hours;
    uint256 public constant MIN_DURATION = 1 hours;
    uint256 public constant MAX_DURATION = 7 days;

    uint8 public constant SIDE_NONE = 0;
    uint8 public constant SIDE_A = 1;
    uint8 public constant SIDE_B = 2;

    uint8 public constant STATUS_OPEN = 0;
    uint8 public constant STATUS_SETTLED = 1;
    uint8 public constant STATUS_DRAW = 2;

    PricePoster public immutable pricePoster;
    ClashBadge public immutable badge;

    struct Stock {
        bytes32 symbol; // e.g. bytes32("NVDA")
        address mainnetFeed; // Chainlink feed proxy on Base mainnet (reference)
        bool active;
    }

    struct Battle {
        uint256 seasonId;
        bytes32 stockA;
        bytes32 stockB;
        int256 startPriceA;
        int256 startPriceB;
        int256 endPriceA;
        int256 endPriceB;
        uint256 endTime;
        uint8 status;
        uint8 winner; // SIDE_A / SIDE_B / SIDE_NONE (draw)
        uint256 votesA;
        uint256 votesB;
        uint256 settledAt;
    }

    struct Season {
        string name;
        uint256 endTime;
        bool finalized;
        address champion;
        bool championClaimed;
    }

    struct Proposal {
        uint256 seasonId;
        bytes32 stockA;
        bytes32 stockB;
        address proposer;
        uint256 votes;
        bool executed;
    }

    mapping(bytes32 => Stock) public stocks;
    bytes32[] public stockList;

    mapping(uint256 => Season) public seasons;
    uint256 public nextSeasonId = 1;

    mapping(uint256 => Battle) public battles;
    uint256 public nextBattleId = 1;

    mapping(uint256 => mapping(address => uint8)) public votedSide; // battleId => voter => side
    mapping(uint256 => mapping(address => bool)) public badgeClaimed; // battleId => voter

    mapping(uint256 => mapping(address => uint256)) public seasonWins; // seasonId => voter => wins
    mapping(uint256 => address) public seasonLeader;
    mapping(uint256 => uint256) public seasonLeaderWins;

    Proposal[] public proposals;
    mapping(uint256 => mapping(address => bool)) public proposalVoted;

    event StockRegistered(bytes32 indexed symbol, address mainnetFeed);
    event StockActiveSet(bytes32 indexed symbol, bool active);
    event SeasonCreated(uint256 indexed seasonId, string name, uint256 endTime);
    event BattleCreated(uint256 indexed battleId, uint256 indexed seasonId, bytes32 stockA, bytes32 stockB, uint256 endTime);
    event Voted(uint256 indexed battleId, address indexed voter, uint8 side);
    event BattleSettled(uint256 indexed battleId, uint8 winner, int256 changeA, int256 changeB);
    event BadgeClaimed(uint256 indexed battleId, address indexed voter, uint256 tokenId);
    event SeasonFinalized(uint256 indexed seasonId, address champion, uint256 wins);
    event SeasonBadgeClaimed(uint256 indexed seasonId, address indexed champion, uint256 tokenId);
    event ProposalCreated(uint256 indexed proposalId, uint256 seasonId, bytes32 stockA, bytes32 stockB, address proposer);
    event ProposalVoted(uint256 indexed proposalId, address indexed voter);

    error UnknownStock(bytes32 symbol);
    error InactiveStock(bytes32 symbol);
    error SameStock();
    error BadDuration();
    error StalePrice(bytes32 symbol);
    error BattleNotOpen();
    error VotingClosed();
    error InvalidSide();
    error AlreadyVoted();
    error NotEnded();
    error AlreadySettled();
    error NotWinner();
    error AlreadyClaimed();
    error SeasonNotEnded();
    error SeasonNotFinalized();
    error NotChampion();
    error UnknownBattle();
    error UnknownSeason();
    error UnknownProposal();

    constructor(address pricePoster_, address badge_) Ownable(msg.sender) {
        pricePoster = PricePoster(pricePoster_);
        badge = ClashBadge(badge_);
    }

    // ---- stocks ----

    function registerStock(bytes32 symbol, address mainnetFeed) external onlyOwner {
        if (stocks[symbol].symbol == bytes32(0)) {
            stockList.push(symbol);
        }
        stocks[symbol] = Stock({symbol: symbol, mainnetFeed: mainnetFeed, active: true});
        emit StockRegistered(symbol, mainnetFeed);
    }

    function setStockActive(bytes32 symbol, bool active) external onlyOwner {
        if (stocks[symbol].symbol == bytes32(0)) revert UnknownStock(symbol);
        stocks[symbol].active = active;
        emit StockActiveSet(symbol, active);
    }

    function getStocks() external view returns (bytes32[] memory) {
        return stockList;
    }

    // ---- seasons ----

    function createSeason(string calldata name, uint256 endTime) external onlyOwner returns (uint256 seasonId) {
        seasonId = nextSeasonId++;
        seasons[seasonId] = Season({name: name, endTime: endTime, finalized: false, champion: address(0), championClaimed: false});
        emit SeasonCreated(seasonId, name, endTime);
    }

    function finalizeSeason(uint256 seasonId) external {
        Season storage s = seasons[seasonId];
        if (s.endTime == 0) revert UnknownSeason();
        if (block.timestamp < s.endTime) revert SeasonNotEnded();
        if (s.finalized) revert AlreadySettled();
        s.finalized = true;
        s.champion = seasonLeader[seasonId];
        emit SeasonFinalized(seasonId, s.champion, seasonLeaderWins[seasonId]);
    }

    function claimSeasonBadge(uint256 seasonId) external nonReentrant {
        Season storage s = seasons[seasonId];
        if (s.endTime == 0) revert UnknownSeason();
        if (!s.finalized) revert SeasonNotFinalized();
        if (msg.sender != s.champion || s.champion == address(0)) revert NotChampion();
        if (s.championClaimed) revert AlreadyClaimed();
        if (seasonWins[seasonId][msg.sender] == 0) revert NotWinner();
        s.championClaimed = true;
        uint256 tokenId = badge.mint(msg.sender, badge.KIND_CHAMPION(), 0, seasonId, bytes32(0), bytes32(0), SIDE_NONE);
        emit SeasonBadgeClaimed(seasonId, msg.sender, tokenId);
    }

    // ---- battles ----

    function createBattle(uint256 seasonId, bytes32 stockA, bytes32 stockB, uint256 duration)
        external
        onlyOwner
        returns (uint256 battleId)
    {
        return _createBattle(seasonId, stockA, stockB, duration);
    }

    function createBattleFromProposal(uint256 proposalId, uint256 duration)
        external
        onlyOwner
        returns (uint256 battleId)
    {
        if (proposalId >= proposals.length) revert UnknownProposal();
        Proposal storage p = proposals[proposalId];
        if (p.executed) revert AlreadySettled();
        p.executed = true;
        return _createBattle(p.seasonId, p.stockA, p.stockB, duration);
    }

    function _createBattle(uint256 seasonId, bytes32 stockA, bytes32 stockB, uint256 duration)
        internal
        returns (uint256 battleId)
    {
        if (seasons[seasonId].endTime == 0) revert UnknownSeason();
        if (stockA == stockB) revert SameStock();
        if (!stocks[stockA].active) revert InactiveStock(stockA);
        if (!stocks[stockB].active) revert InactiveStock(stockB);
        if (duration < MIN_DURATION || duration > MAX_DURATION) revert BadDuration();
        (int256 priceA, uint256 updatedA,) = pricePoster.getQuote(stockA);
        (int256 priceB, uint256 updatedB,) = pricePoster.getQuote(stockB);
        if (block.timestamp - updatedA > MAX_PRICE_AGE) revert StalePrice(stockA);
        if (block.timestamp - updatedB > MAX_PRICE_AGE) revert StalePrice(stockB);

        battleId = nextBattleId++;
        battles[battleId] = Battle({
            seasonId: seasonId,
            stockA: stockA,
            stockB: stockB,
            startPriceA: priceA,
            startPriceB: priceB,
            endPriceA: 0,
            endPriceB: 0,
            endTime: block.timestamp + duration,
            status: STATUS_OPEN,
            winner: SIDE_NONE,
            votesA: 0,
            votesB: 0,
            settledAt: 0
        });
        emit BattleCreated(battleId, seasonId, stockA, stockB, block.timestamp + duration);
    }

    function vote(uint256 battleId, uint8 side) external {
        if (battleId == 0 || battleId >= nextBattleId) revert UnknownBattle();
        if (side != SIDE_A && side != SIDE_B) revert InvalidSide();
        Battle storage b = battles[battleId];
        if (b.status != STATUS_OPEN) revert BattleNotOpen();
        if (block.timestamp >= b.endTime) revert VotingClosed();
        if (votedSide[battleId][msg.sender] != SIDE_NONE) revert AlreadyVoted();
        votedSide[battleId][msg.sender] = side;
        if (side == SIDE_A) {
            b.votesA++;
        } else {
            b.votesB++;
        }
        emit Voted(battleId, msg.sender, side);
    }

    /// @notice Settle a battle from keeper-posted end prices. Anyone can call.
    /// Winner = the stock with the larger percentage price change (basis
    /// points) between battle start and end. Equal change = draw, no badges.
    function settle(uint256 battleId) external {
        if (battleId == 0 || battleId >= nextBattleId) revert UnknownBattle();
        Battle storage b = battles[battleId];
        if (b.status != STATUS_OPEN) revert AlreadySettled();
        if (block.timestamp < b.endTime) revert NotEnded();
        (int256 priceA, uint256 updatedA,) = pricePoster.getQuote(b.stockA);
        (int256 priceB, uint256 updatedB,) = pricePoster.getQuote(b.stockB);
        if (block.timestamp - updatedA > MAX_PRICE_AGE) revert StalePrice(b.stockA);
        if (block.timestamp - updatedB > MAX_PRICE_AGE) revert StalePrice(b.stockB);

        b.endPriceA = priceA;
        b.endPriceB = priceB;
        int256 changeA = (priceA - b.startPriceA) * 10_000 / b.startPriceA;
        int256 changeB = (priceB - b.startPriceB) * 10_000 / b.startPriceB;
        b.settledAt = block.timestamp;
        if (changeA == changeB) {
            b.status = STATUS_DRAW;
            b.winner = SIDE_NONE;
        } else {
            b.status = STATUS_SETTLED;
            b.winner = changeA > changeB ? SIDE_A : SIDE_B;
        }
        emit BattleSettled(battleId, b.winner, changeA, changeB);
    }

    /// @notice Claim the winner badge for a settled battle. One claim per voter.
    function claimBadge(uint256 battleId) external nonReentrant returns (uint256 tokenId) {
        if (battleId == 0 || battleId >= nextBattleId) revert UnknownBattle();
        Battle storage b = battles[battleId];
        if (b.status != STATUS_SETTLED) revert BattleNotOpen();
        if (votedSide[battleId][msg.sender] != b.winner) revert NotWinner();
        if (badgeClaimed[battleId][msg.sender]) revert AlreadyClaimed();
        badgeClaimed[battleId][msg.sender] = true;

        uint256 wins = ++seasonWins[b.seasonId][msg.sender];
        if (wins > seasonLeaderWins[b.seasonId]) {
            seasonLeaderWins[b.seasonId] = wins;
            seasonLeader[b.seasonId] = msg.sender;
        }

        tokenId = badge.mint(msg.sender, badge.KIND_WINNER(), battleId, b.seasonId, b.stockA, b.stockB, b.winner);
        emit BadgeClaimed(battleId, msg.sender, tokenId);
    }

    // ---- community proposals ----

    function proposeBattle(uint256 seasonId, bytes32 stockA, bytes32 stockB) external returns (uint256 proposalId) {
        if (seasons[seasonId].endTime == 0) revert UnknownSeason();
        if (stockA == stockB) revert SameStock();
        if (!stocks[stockA].active) revert InactiveStock(stockA);
        if (!stocks[stockB].active) revert InactiveStock(stockB);
        proposalId = proposals.length;
        proposals.push(
            Proposal({
                seasonId: seasonId,
                stockA: stockA,
                stockB: stockB,
                proposer: msg.sender,
                votes: 0,
                executed: false
            })
        );
        emit ProposalCreated(proposalId, seasonId, stockA, stockB, msg.sender);
    }

    function voteProposal(uint256 proposalId) external {
        if (proposalId >= proposals.length) revert UnknownProposal();
        if (proposalVoted[proposalId][msg.sender]) revert AlreadyVoted();
        proposalVoted[proposalId][msg.sender] = true;
        proposals[proposalId].votes++;
        emit ProposalVoted(proposalId, msg.sender);
    }

    function getProposalCount() external view returns (uint256) {
        return proposals.length;
    }

    function getBattle(uint256 battleId) external view returns (Battle memory) {
        if (battleId == 0 || battleId >= nextBattleId) revert UnknownBattle();
        return battles[battleId];
    }
}
