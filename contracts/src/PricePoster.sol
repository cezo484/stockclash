// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/// @title PricePoster
/// @notice Keeper-posted price oracle for StockClash.
/// @dev Chainlink Data Feeds for Coinbase tokenized stocks (B20) exist on
/// Base MAINNET only. Chainlink's reference data directory lists exactly 11
/// feeds on Base Sepolia (ETH/USD, BTC/USD, LINK/USD, cbETH, stables...) and
/// zero equity feeds, verified 2026-12-08. So the keeper reads the live
/// mainnet Chainlink feed (read-only, no key) and posts the price here on
/// Base Sepolia, with source + timestamp. StockClash enforces a 24h
/// staleness guard. This is a transparent demo limitation, documented in
/// README.md and SECURITY.md. No funds flow through this contract.
contract PricePoster is Ownable {
    /// @notice Price quotes use 8 decimals, matching Chainlink equity feeds.
    uint8 public constant DECIMALS = 8;

    struct Quote {
        int256 price; // 8 decimals, must be > 0
        uint256 updatedAt; // timestamp the keeper observed the source price
        string source; // e.g. "chainlink:base-mainnet:0x0468...8513"
    }

    mapping(bytes32 => Quote) private _quotes;

    address public keeper;

    event PricePosted(bytes32 indexed symbol, int256 price, uint256 updatedAt, string source);
    event KeeperSet(address indexed keeper);

    error NotKeeper();
    error InvalidPrice();
    error NoQuote(bytes32 symbol);

    modifier onlyKeeper() {
        if (msg.sender != keeper && msg.sender != owner()) revert NotKeeper();
        _;
    }

    constructor(address keeper_) Ownable(msg.sender) {
        keeper = keeper_;
    }

    function setKeeper(address keeper_) external onlyOwner {
        keeper = keeper_;
        emit KeeperSet(keeper_);
    }

    /// @notice Post a fresh price observation. Only the keeper (or owner).
    function postPrice(bytes32 symbol, int256 price, uint256 updatedAt, string calldata source)
        external
        onlyKeeper
    {
        if (price <= 0) revert InvalidPrice();
        _quotes[symbol] = Quote({price: price, updatedAt: updatedAt, source: source});
        emit PricePosted(symbol, price, updatedAt, source);
    }

    /// @notice Read the latest posted quote for a symbol. Reverts if never posted.
    function getQuote(bytes32 symbol) external view returns (int256 price, uint256 updatedAt, string memory source) {
        Quote storage q = _quotes[symbol];
        if (q.price <= 0) revert NoQuote(symbol);
        return (q.price, q.updatedAt, q.source);
    }

    /// @notice True when a quote exists and is at most `maxAge` seconds old.
    function isFresh(bytes32 symbol, uint256 maxAge) external view returns (bool) {
        Quote storage q = _quotes[symbol];
        if (q.price <= 0) return false;
        if (q.updatedAt > block.timestamp) return false;
        return block.timestamp - q.updatedAt <= maxAge;
    }
}
