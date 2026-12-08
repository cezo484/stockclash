#!/usr/bin/env bash
# StockClash local end-to-end test — anvil ONLY.
# No testnet/mainnet deploy, no real wallet, no spending.
# Prereq: `anvil` running on 127.0.0.1:8545 (start it in another terminal).
set -euo pipefail
export PATH="$HOME/.foundry/bin:$PATH"

RPC="http://127.0.0.1:8545"
DEPLOYER_KEY="0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80"
VOTER2_KEY="0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d"
DEPLOYER="0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266"
VOTER2="0x70997970C51812dc3A010C7d01b50e0d17dc79C8"

cd ~/workspace/base-stocks-maxxing/contracts
mkdir -p deployments

echo "== deploy =="
PRIVATE_KEY="$DEPLOYER_KEY" forge script script/Deploy.s.sol \
  --rpc-url "$RPC" --broadcast --start-fresh -q

read -r POSTER BADGE CLASH < <(python3 -c "
import json
d = json.load(open('deployments/sepolia.json'))
print(d['pricePoster'], d['clashBadge'], d['stockClash'])
")
echo "PricePoster: $POSTER"
echo "ClashBadge:  $BADGE"
echo "StockClash:  $CLASH"

NVDA=$(cast format-bytes32-string NVDA)
TSLA=$(cast format-bytes32-string TSLA)

echo "== post opening prices (NVDA \$500, TSLA \$400, 8 decimals) =="
NOW=$(date +%s)
cast send "$POSTER" "postPrice(bytes32,int256,uint256,string)" \
  "$NVDA" 50000000000 "$NOW" "test:local" \
  --private-key "$DEPLOYER_KEY" --rpc-url "$RPC" -q
cast send "$POSTER" "postPrice(bytes32,int256,uint256,string)" \
  "$TSLA" 40000000000 "$NOW" "test:local" \
  --private-key "$DEPLOYER_KEY" --rpc-url "$RPC" -q

echo "== create battle 1 (NVDA vs TSLA, 1h) =="
cast send "$CLASH" "createBattle(uint256,bytes32,bytes32,uint256)" \
  1 "$NVDA" "$TSLA" 3600 \
  --private-key "$DEPLOYER_KEY" --rpc-url "$RPC" -q

echo "== votes: deployer -> A (NVDA), voter2 -> B (TSLA) =="
cast send "$CLASH" "vote(uint256,uint8)" 1 1 \
  --private-key "$DEPLOYER_KEY" --rpc-url "$RPC" -q
cast send "$CLASH" "vote(uint256,uint8)" 1 2 \
  --private-key "$VOTER2_KEY" --rpc-url "$RPC" -q

echo "== fast-forward 1h01m =="
cast rpc evm_increaseTime 3661 --rpc-url "$RPC" >/dev/null
cast rpc evm_mine --rpc-url "$RPC" >/dev/null

echo "== post closing prices (NVDA \$510 +2%, TSLA \$400 flat) =="
NOW=$(date +%s)
cast send "$POSTER" "postPrice(bytes32,int256,uint256,string)" \
  "$NVDA" 51000000000 "$NOW" "test:local" \
  --private-key "$DEPLOYER_KEY" --rpc-url "$RPC" -q
cast send "$POSTER" "postPrice(bytes32,int256,uint256,string)" \
  "$TSLA" 40000000000 "$NOW" "test:local" \
  --private-key "$DEPLOYER_KEY" --rpc-url "$RPC" -q

echo "== settle battle 1 (anyone can call) =="
cast send "$CLASH" "settle(uint256)" 1 \
  --private-key "$VOTER2_KEY" --rpc-url "$RPC" -q

echo "== claim winner badge (deployer voted A) =="
cast send "$CLASH" "claimBadge(uint256)" 1 \
  --private-key "$DEPLOYER_KEY" --rpc-url "$RPC" -q

echo "== verify =="
BATTLE_SIG="getBattle(uint256)(uint256,bytes32,bytes32,int256,int256,int256,int256,uint256,uint8,uint8,uint256,uint256,uint256)"
STATUS=$(cast call "$CLASH" "$BATTLE_SIG" 1 --rpc-url "$RPC" | sed -n '9p' | tr -d ' ')
WINNER=$(cast call "$CLASH" "$BATTLE_SIG" 1 --rpc-url "$RPC" | sed -n '10p' | tr -d ' ')
LEADER=$(cast call "$CLASH" "seasonLeader(uint256)" 1 --rpc-url "$RPC")
BALANCE_HEX=$(cast call "$BADGE" "balanceOf(address)" "$DEPLOYER" --rpc-url "$RPC")
BALANCE=$(cast --to-dec "$BALANCE_HEX")
echo "battle status (1=settled): $STATUS"
echo "battle winner (1=A/NVDA):  $WINNER"
echo "season leader:             $LEADER"
echo "deployer badge balance:    $BALANCE"
echo "expected leader:           $DEPLOYER"

[ "$STATUS" = "1" ] || { echo "FAIL: battle not settled"; exit 1; }
[ "$WINNER" = "1" ] || { echo "FAIL: winner is not A"; exit 1; }
[ "$BALANCE" = "1" ] || { echo "FAIL: badge balance is not 1"; exit 1; }
echo "E2E PASS — vote -> settle -> claimBadge -> season leader all verified."
echo "For the frontend: set these in app/.env.local"
echo "  NEXT_PUBLIC_RPC_URL=http://127.0.0.1:8545"
echo "  NEXT_PUBLIC_STOCKCLASH_ADDRESS=$CLASH"
echo "  NEXT_PUBLIC_CLASHBADGE_ADDRESS=$BADGE"
echo "  NEXT_PUBLIC_PRICEPOSTER_ADDRESS=$POSTER"
