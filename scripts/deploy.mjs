/**
 * StarkStealth — Sepolia deployment (starknet.js v9)
 *
 * Usage:
 *   STARKNET_PRIVATE_KEY=0x... ACCOUNT_ADDRESS=0x... node deploy.mjs
 *
 * After running, paste the printed addresses into:
 *   sdk/src/addresses.ts  → SEPOLIA.REGISTRY, SEPOLIA.STEALTH_ACCOUNT_CLASS_HASH
 *   sdk/src/crypto.ts     → STEALTH_ACCOUNT_CLASS_HASH constant
 */

import { RpcProvider, Account, json } from './node_modules/starknet/dist/index.mjs';
import { readFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

const RPC_URL = process.env.RPC_URL ?? 'https://starknet-sepolia.g.alchemy.com/starknet/version/rpc/v0_8/demo';
const PRIVATE_KEY = process.env.STARKNET_PRIVATE_KEY;
const ACCOUNT_ADDRESS = process.env.ACCOUNT_ADDRESS;

if (!PRIVATE_KEY || !ACCOUNT_ADDRESS) {
  console.error('Usage: STARKNET_PRIVATE_KEY=0x... ACCOUNT_ADDRESS=0x... node deploy.mjs');
  process.exit(1);
}

const ARTIFACTS = resolve(__dirname, '../contracts/target/dev');

function sierra(name) {
  return json.parse(readFileSync(resolve(ARTIFACTS, `starkstealth_${name}.contract_class.json`)).toString('ascii'));
}

function casm(name) {
  return json.parse(readFileSync(resolve(ARTIFACTS, `starkstealth_${name}.compiled_contract_class.json`)).toString('ascii'));
}

async function main() {
  console.log('RPC:', RPC_URL);

  // v9: RpcProvider takes nodeUrl directly in options object (same as before)
  const provider = new RpcProvider({ nodeUrl: RPC_URL });

  const block = await provider.getBlockLatestAccepted();
  console.log('Latest block:', block.block_number);

  // v9: Account constructor takes options object { provider, address, signer }
  const account = new Account({ provider, address: ACCOUNT_ADDRESS, signer: PRIVATE_KEY });
  console.log('Using account:', ACCOUNT_ADDRESS);

  // ── 1. Declare StealthAccount ───────────────────────────────────────────────
  console.log('\n[1/2] Declaring StealthAccount...');
  let accountClassHash;
  try {
    const declareResult = await account.declare({
      contract: sierra('StealthAccount'),
      casm: casm('StealthAccount'),
    });
    console.log('  Class hash:', declareResult.class_hash);
    await provider.waitForTransaction(declareResult.transaction_hash);
    accountClassHash = declareResult.class_hash;
    console.log('  Declared!');
  } catch (e) {
    const match = e.message?.match(/Class with hash (0x[0-9a-f]+) is already declared/i);
    if (match) {
      accountClassHash = match[1];
      console.log('  Already declared. Class hash:', accountClassHash);
    } else {
      throw e;
    }
  }

  // ── 2. Declare + Deploy StealthRegistry ────────────────────────────────────
  console.log('\n[2/2] Deploying StealthRegistry...');
  let registryClassHash;
  try {
    const registryDeclare = await account.declare({
      contract: sierra('StealthRegistry'),
      casm: casm('StealthRegistry'),
    });
    console.log('  Registry class hash:', registryDeclare.class_hash);
    await provider.waitForTransaction(registryDeclare.transaction_hash);
    registryClassHash = registryDeclare.class_hash;
    console.log('  Declared!');
  } catch (e) {
    const match = e.message?.match(/Class with hash (0x[0-9a-f]+) is already declared/i);
    if (match) {
      registryClassHash = match[1];
      console.log('  Already declared. Class hash:', registryClassHash);
    } else {
      throw e;
    }
  }

  const deployResult = await account.deploy({ classHash: registryClassHash });
  console.log('  Deploy tx:', deployResult.transaction_hash);
  await provider.waitForTransaction(deployResult.transaction_hash);

  const registryAddress = Array.isArray(deployResult.contract_address)
    ? deployResult.contract_address[0]
    : deployResult.contract_address;
  console.log('  Registry address:', registryAddress);

  // ── Summary ─────────────────────────────────────────────────────────────────
  console.log('\n═══════════════════════════════════════════════════════');
  console.log('DEPLOYMENT COMPLETE');
  console.log('═══════════════════════════════════════════════════════');
  console.log(`STEALTH_ACCOUNT_CLASS_HASH = '${accountClassHash}'`);
  console.log(`REGISTRY_ADDRESS           = '${registryAddress}'`);
  console.log('═══════════════════════════════════════════════════════');
  console.log('\nUpdate:');
  console.log('  sdk/src/addresses.ts  → SEPOLIA.REGISTRY, SEPOLIA.STEALTH_ACCOUNT_CLASS_HASH');
  console.log('  sdk/src/crypto.ts     → STEALTH_ACCOUNT_CLASS_HASH constant');
  console.log('\nVoyager:');
  console.log('  https://sepolia.voyager.online/contract/' + registryAddress);
}

main().catch(err => {
  console.error('\nFailed:', err.message ?? err);
  process.exit(1);
});
