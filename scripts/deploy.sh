#!/usr/bin/env bash
# StarkStealth — Sepolia deployment script (starkli)
#
# Usage:
#   export DEPLOYER_ADDRESS=0x...
#   export DEPLOYER_PRIVATE_KEY=0x...
#   bash scripts/deploy.sh

set -euo pipefail

STARKLI="${HOME}/.starkli/bin/starkli"
RPC="${RPC_URL:-https://api.cartridge.gg/x/starknet/sepolia}"
ARTIFACTS="$(cd "$(dirname "$0")/../contracts/target/dev" && pwd)"

if [[ -z "${DEPLOYER_ADDRESS:-}" || -z "${DEPLOYER_PRIVATE_KEY:-}" ]]; then
  echo "ERROR: Set DEPLOYER_ADDRESS and DEPLOYER_PRIVATE_KEY env vars"
  exit 1
fi

echo "Deployer : $DEPLOYER_ADDRESS"
echo "RPC      : $RPC"
echo ""

# starkli needs the private key as a keystore file or via STARKNET_PRIVATE_KEY
export STARKNET_PRIVATE_KEY="$DEPLOYER_PRIVATE_KEY"
export STARKNET_ACCOUNT_ADDRESS="$DEPLOYER_ADDRESS"
export STARKNET_RPC="$RPC"

# ── 1. Declare StealthAccount ─────────────────────────────────────────────────
echo "[1/2] Declaring StealthAccount..."
ACCOUNT_CLASS_HASH=$(
  "$STARKLI" declare \
    --account "$DEPLOYER_ADDRESS" \
    --private-key "$DEPLOYER_PRIVATE_KEY" \
    --rpc "$RPC" \
    --watch \
    "$ARTIFACTS/starkstealth_StealthAccount.contract_class.json" \
    2>&1 | tee /dev/stderr | grep -oE '0x[0-9a-f]+' | tail -1
)

echo "  StealthAccount class hash: $ACCOUNT_CLASS_HASH"

# ── 2. Deploy StealthRegistry ─────────────────────────────────────────────────
echo ""
echo "[2/2] Deploying StealthRegistry..."
REGISTRY_ADDRESS=$(
  "$STARKLI" deploy \
    --account "$DEPLOYER_ADDRESS" \
    --private-key "$DEPLOYER_PRIVATE_KEY" \
    --rpc "$RPC" \
    --watch \
    "$ACCOUNT_CLASS_HASH" \
    2>&1 | tee /dev/stderr | grep -oE '0x[0-9a-f]+' | tail -1
)

# StealthRegistry has no constructor args — declare+deploy separately
REGISTRY_CLASS_HASH=$(
  "$STARKLI" declare \
    --account "$DEPLOYER_ADDRESS" \
    --private-key "$DEPLOYER_PRIVATE_KEY" \
    --rpc "$RPC" \
    --watch \
    "$ARTIFACTS/starkstealth_StealthRegistry.contract_class.json" \
    2>&1 | tee /dev/stderr | grep -oE '0x[0-9a-f]+' | tail -1
)

REGISTRY_ADDRESS=$(
  "$STARKLI" deploy \
    --account "$DEPLOYER_ADDRESS" \
    --private-key "$DEPLOYER_PRIVATE_KEY" \
    --rpc "$RPC" \
    --watch \
    "$REGISTRY_CLASS_HASH" \
    2>&1 | tee /dev/stderr | grep -oE '0x[0-9a-f]+' | tail -1
)

echo "  StealthRegistry address: $REGISTRY_ADDRESS"

# ── Summary ───────────────────────────────────────────────────────────────────
echo ""
echo "═══════════════════════════════════════════════════════"
echo "DEPLOYMENT COMPLETE — paste these into your config:"
echo "═══════════════════════════════════════════════════════"
echo "STEALTH_ACCOUNT_CLASS_HASH = '$ACCOUNT_CLASS_HASH'"
echo "REGISTRY_ADDRESS           = '$REGISTRY_ADDRESS'"
echo "═══════════════════════════════════════════════════════"
echo ""
echo "Update:"
echo "  sdk/src/addresses.ts  → SEPOLIA.REGISTRY, SEPOLIA.STEALTH_ACCOUNT_CLASS_HASH"
echo "  sdk/src/crypto.ts     → STEALTH_ACCOUNT_CLASS_HASH constant"
