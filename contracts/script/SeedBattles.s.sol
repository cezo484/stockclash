// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {StockClash} from "../src/StockClash.sol";

/// @title Seed StockClash battles on Base Sepolia
/// @notice Run AFTER the keeper has posted fresh prices (keeper/post-prices.mjs).
/// Creates the 6 weekly seed battles + 1 short demo battle (6h) in Season 1.
/// Env: PRIVATE_KEY, STOCKCLASH_ADDRESS.
/// DO NOT RUN without Mehmet's explicit approval.
contract SeedBattles is Script {
    function run() external {
        uint256 deployerKey = vm.envUint("PRIVATE_KEY");
        address clashAddr = vm.envAddress("STOCKCLASH_ADDRESS");
        StockClash clash = StockClash(clashAddr);

        vm.startBroadcast(deployerKey);
        clash.createBattle(1, bytes32("NVDA"), bytes32("TSLA"), 7 days);
        clash.createBattle(1, bytes32("AAPL"), bytes32("MSFT"), 7 days);
        clash.createBattle(1, bytes32("META"), bytes32("GOOGL"), 7 days);
        clash.createBattle(1, bytes32("AMZN"), bytes32("NFLX"), 7 days);
        clash.createBattle(1, bytes32("AMD"), bytes32("INTC"), 7 days);
        clash.createBattle(1, bytes32("COIN"), bytes32("PLTR"), 7 days);
        // Short demo battle so settlement + badge claim can be shown in the
        // demo video before the weekly battles end.
        clash.createBattle(1, bytes32("NVDA"), bytes32("AAPL"), 6 hours);
        vm.stopBroadcast();

        console.log("Seeded 7 battles in StockClash:", clashAddr);
    }
}
