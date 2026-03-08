/**
 * StarkStealth — Sepolia deployment script
 *
 * Deploys:
 *   1. Declares StealthAccount class  (class_hash only — no constructor needed at declare)
 *   2. Deploys StealthRegistry contract
 *
 * After running, paste the printed addresses into:
 *   sdk/src/addresses.ts  → SEPOLIA.REGISTRY, SEPOLIA.STEALTH_ACCOUNT_CLASS_HASH
 *   sdk/src/crypto.ts     → STEALTH_ACCOUNT_CLASS_HASH
 *   demo/lib/starknet.ts  → REGISTRY_ADDRESS
 *
 * Usage:
 *   export DEPLOYER_ADDRESS=0x...
 *   export DEPLOYER_PRIVATE_KEY=0x...
 *   npx ts-node scripts/deploy.ts
 */

import fs from 'fs';
import path from 'path';
import { RpcProvider, Account, Contract, json, CallData } from 'starknet';

const RPC_URL = process.env.RPC_URL ?? 'https://api.cartridge.gg/x/starknet/sepolia';
const DEPLOYER_ADDRESS = process.env.DEPLOYER_ADDRESS;
const DEPLOYER_PRIVATE_KEY = process.env.DEPLOYER_PRIVATE_KEY;

if (!DEPLOYER_ADDRESS || !DEPLOYER_PRIVATE_KEY) {
  console.error('Set DEPLOYER_ADDRESS and DEPLOYER_PRIVATE_KEY env vars');
  process.exit(1);
}

const ARTIFACTS = path.join(__dirname, '../contracts/target/dev');

function readSierra(name: string) {
  return json.parse(
    fs.readFileSync(path.join(ARTIFACTS, `starkstealth_${name}.contract_class.json`), 'utf-8'),
  );
}

function readCasm(name: string) {
  return json.parse(
    fs.readFileSync(
      path.join(ARTIFACTS, `starkstealth_${name}.compiled_contract_class.json`),
      'utf-8',
    ),
  );
}

async function main() {
  const provider = new RpcProvider({ nodeUrl: RPC_URL, blockIdentifier: 'latest' });
  const deployer = new Account(provider, DEPLOYER_ADDRESS!, DEPLOYER_PRIVATE_KEY!);

  console.log('Deployer:', DEPLOYER_ADDRESS);
  console.log('RPC:', RPC_URL);

  // ── 1. Declare StealthAccount ──────────────────────────────────────────────
  console.log('\n[1/2] Declaring StealthAccount...');
  const accountSierra = readSierra('StealthAccount');
  const accountCasm = readCasm('StealthAccount');

  let accountClassHash: string;
  try {
    const declareResult = await deployer.declare({
      contract: accountSierra,
      casm: accountCasm,
    });
    await provider.waitForTransaction(declareResult.transaction_hash);
    accountClassHash = declareResult.class_hash;
    console.log('  tx:', declareResult.transaction_hash);
  } catch (e: unknown) {
    // Already declared — extract class hash from error or re-declare response
    const msg = e instanceof Error ? e.message : String(e);
    const match = msg.match(/Class with hash (0x[0-9a-f]+) is already declared/i);
    if (match) {
      accountClassHash = match[1];
      console.log('  Already declared, class hash:', accountClassHash);
    } else {
      throw e;
    }
  }
  console.log('  StealthAccount class hash:', accountClassHash);

  // ── 2. Deploy StealthRegistry ──────────────────────────────────────────────
  console.log('\n[2/2] Deploying StealthRegistry...');
  const registrySierra = readSierra('StealthRegistry');
  const registryCasm = readCasm('StealthRegistry');

  const deployResponse = await deployer.declareAndDeploy({
    contract: registrySierra,
    casm: registryCasm,
    constructorCalldata: CallData.compile({}),
  });

  await provider.waitForTransaction(deployResponse.deploy.transaction_hash);
  const registryAddress = deployResponse.deploy.contract_address;

  console.log('  tx:', deployResponse.deploy.transaction_hash);
  console.log('  StealthRegistry address:', registryAddress);

  // ── Summary ────────────────────────────────────────────────────────────────
  console.log('\n═══════════════════════════════════════════════════════');
  console.log('DEPLOYMENT COMPLETE — paste these into your config:');
  console.log('═══════════════════════════════════════════════════════');
  console.log(`STEALTH_ACCOUNT_CLASS_HASH = '${accountClassHash}'`);
  console.log(`REGISTRY_ADDRESS           = '${registryAddress}'`);
  console.log('═══════════════════════════════════════════════════════');
  console.log('\nUpdate these files:');
  console.log('  sdk/src/addresses.ts   → SEPOLIA.REGISTRY, SEPOLIA.STEALTH_ACCOUNT_CLASS_HASH');
  console.log('  sdk/src/crypto.ts      → STEALTH_ACCOUNT_CLASS_HASH constant');
  console.log('  demo/lib/starknet.ts   → REGISTRY_ADDRESS');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
