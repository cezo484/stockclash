// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {PricePoster} from "../src/PricePoster.sol";
import {ClashBadge} from "../src/ClashBadge.sol";
import {StockClash} from "../src/StockClash.sol";

/// @title Deploy StockClash to Base Sepolia
/// @notice DO NOT RUN without Mehmet's explicit approval. Deploying needs a
/// funded deployer wallet (Sepolia ETH) and writes live testnet state.
/// Order of operations (each step verified separately):
///   1. This script: deploy PricePoster (keeper = deployer), ClashBadge,
///      StockClash; set badge minter; register 12 stocks with their Base
///      mainnet Chainlink feed addresses; create Season 1. NO battles yet.
///   2. Keeper (keeper/post-prices.mjs, run once): reads live Base mainnet
///      Chainlink prices and posts them to PricePoster on Sepolia.
///   3. SeedBattles.s.sol: creates 6 weekly seed battles + 1 short demo
///      battle (6h) — requires fresh keeper prices from step 2.
contract Deploy is Script {
    function run() external {
        uint256 deployerKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerKey);
        vm.startBroadcast(deployerKey);

        PricePoster poster = new PricePoster(deployer);
        ClashBadge badge = new ClashBadge(deployer);
        StockClash clash = new StockClash(address(poster), address(badge));
        badge.setMinter(address(clash));

        // Base mainnet Chainlink feed proxies (verified 2026-12-08 via the
        // Chainlink reference data directory + live latestRoundData reads).
        clash.registerStock(bytes32("NVDA"), 0x04689a41629776563E6822F76f2e57D148d28513);
        clash.registerStock(bytes32("TSLA"), 0xFaf869185383a24F8cb00e27BdA6b63B9905DCb4);
        clash.registerStock(bytes32("AAPL"), 0x787f13dEa48Db0897CbCDD985de77809D837F988);
        clash.registerStock(bytes32("MSFT"), 0xeB10A6c9aa7E537aEd766C08c35Dae35B321b18c);
        clash.registerStock(bytes32("META"), 0x6526aE6797A76123638b863AeE4dD27Ba4E4b27D);
        clash.registerStock(bytes32("GOOGL"), 0x5bF49E0ffA937CE2FfF033c739aD7C634c4D34F2);
        clash.registerStock(bytes32("AMZN"), 0x06A8E4b3aBB3B7543d8396FB2B763d22820cB295);
        clash.registerStock(bytes32("NFLX"), 0x47B87f45bD4b579c39384BfDEc9B22aF43946E23);
        clash.registerStock(bytes32("AMD"), 0xCF5fc199F6Fd382c06268Eb68205C134E533baF1);
        clash.registerStock(bytes32("INTC"), 0xAB657C39bac0D5886250D70849e2E3E008F2EECB);
        clash.registerStock(bytes32("COIN"), 0x408e44f504A7371a345F03a73dDC96A4b48e8aa7);
        clash.registerStock(bytes32("PLTR"), 0xe4A7ae370fbaed5B05F9bA1af56D2B5E10c8A0a5);

        uint256 seasonId = clash.createSeason("Season 1 - Opening Week", block.timestamp + 7 days);

        vm.stopBroadcast();

        console.log("PricePoster:", address(poster));
        console.log("ClashBadge:", address(badge));
        console.log("StockClash:", address(clash));
        console.log("Season:", seasonId);
        console.log("Deployer/keeper:", deployer);

        string memory json = string.concat(
            '{"pricePoster":"',
            vm.toString(address(poster)),
            '","clashBadge":"',
            vm.toString(address(badge)),
            '","stockClash":"',
            vm.toString(address(clash)),
            '","seasonId":1,"chainId":84532}'
        );
        vm.writeJson(json, "./deployments/sepolia.json");
    }
}
