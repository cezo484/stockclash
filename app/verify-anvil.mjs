// Verifies the app's event-scan paths (useMyBadges / useLeaderboard) against
// the local anvil deployment, using the same viem calls the app makes.
// Usage: node --experimental-strip-types? No — plain node with viem from
// app/node_modules. Run: `node verify-anvil.mjs` from the app directory.
import { createPublicClient, http, parseAbiItem } from "viem";

const RPC = process.env.NEXT_PUBLIC_RPC_URL || "http://127.0.0.1:8545";
const CLASH = process.env.NEXT_PUBLIC_STOCKCLASH_ADDRESS;
const BADGE = process.env.NEXT_PUBLIC_CLASHBADGE_ADDRESS;
const DEPLOYER = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";

const client = createPublicClient({ transport: http(RPC) });
const badgeMinted = parseAbiItem(
  "event BadgeMinted(uint256 indexed tokenId, address indexed to, uint8 kind, uint256 battleId, uint256 seasonId)",
);
const badgeClaimed = parseAbiItem(
  "event BadgeClaimed(uint256 indexed battleId, address indexed voter, uint256 tokenId)",
);

const show = (v) => JSON.stringify(v, (_, x) => (typeof x === "bigint" ? x.toString() : x));

const minted = await client.getLogs({
  address: BADGE,
  event: badgeMinted,
  args: { to: DEPLOYER },
  fromBlock: 0n,
  toBlock: "latest",
});
console.log("BadgeMinted logs for deployer:", minted.length, show(minted[0]?.args));

const claimed = await client.getLogs({
  address: CLASH,
  event: badgeClaimed,
  fromBlock: 0n,
  toBlock: "latest",
});
console.log("BadgeClaimed logs:", claimed.length, show(claimed[0]?.args));

const battle = await client.readContract({
  address: CLASH,
  abi: [
    {
      type: "function",
      name: "getBattle",
      inputs: [{ type: "uint256" }],
      outputs: [
        { type: "uint256" }, { type: "bytes32" }, { type: "bytes32" },
        { type: "int256" }, { type: "int256" }, { type: "int256" }, { type: "int256" },
        { type: "uint256" }, { type: "uint8" }, { type: "uint8" },
        { type: "uint256" }, { type: "uint256" }, { type: "uint256" },
      ],
      stateMutability: "view",
    },
  ],
  functionName: "getBattle",
  args: [1n],
});
console.log("battle 1:", {
  seasonId: battle[0].toString(),
  stockA: Buffer.from(battle[1].slice(2), "hex").toString().replace(/\0.*$/, ""),
  stockB: Buffer.from(battle[2].slice(2), "hex").toString().replace(/\0.*$/, ""),
  status: battle[8],
  winner: battle[9],
  votesA: battle[10].toString(),
  votesB: battle[11].toString(),
});

if (minted.length !== 1 || claimed.length !== 1 || battle[8] !== 1 || battle[9] !== 1) {
  console.error("VERIFY FAIL");
  process.exit(1);
}
console.log("VERIFY PASS — app read paths (getLogs + getBattle) work against anvil.");
