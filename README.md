# StarkStealth

**Stealth address standard and SDK for Starknet.**

StarkStealth is a stealth address protocol for Starknet — the first implementation of private one-time recipient addresses on Starknet, analogous to [ERC-5564](https://eips.ethereum.org/EIPS/eip-5564) on Ethereum. It lets senders pay recipients without revealing the recipient's wallet address on-chain.

Submitted to the [Starknet Re{define} Hackathon](https://hackathon.starknet.io/) — Privacy Track.

---

## How it works

1. **Receiver** generates a stealth meta-address `st:sn:0x<spend_pub><view_pub>` and registers it on-chain.
2. **Sender** uses the SDK to derive a one-time stealth address from the meta-address, transfers funds there, and publishes an announcement on-chain.
3. **Receiver** scans announcements using their view key, identifies their funds, and recovers the private key to the stealth address.
4. **Receiver** deploys the stealth account (Cairo AA) and spends from it.

The stealth address is a full Cairo account contract — not an EOA hack. It supports multicall, paymasters, and future upgradeability.

---

## Repository structure

```
contracts/          Cairo contracts (StealthRegistry + StealthAccount)
sdk/                TypeScript SDK (npm: starkstealth)
demo/               Next.js demo UI
spec/               SRC-stealth standard proposal doc
scripts/            Deployment scripts
```

---

## Contracts

| Contract | Address (Sepolia) |
|----------|-------------------|
| StealthRegistry | `0x53b27fad72dbf75570c2969af2803a3b1497aa8e090ad8b591137f75cb092f8` |
| StealthAccount class hash | `0x38ae36cc222bb5d217bf5ae4666f9dec61a2131d6fc4d40a10f01f981d1422c` |

### StealthRegistry

Stores stealth meta-addresses and emits `StealthAnnouncement` events.

```cairo
fn register_meta_address(ref self, spend_pub_key: felt252, view_pub_key: felt252)
fn get_meta_address(self: @ContractState, owner: ContractAddress) -> (felt252, felt252)
fn announce(ref self, stealth_address: ContractAddress, ephemeral_pub_key: felt252, view_tag: u8)
```

### StealthAccount

A Cairo AA account whose owner is the stealth spending key. Deployed counterfactually — funds arrive before the contract exists, and the receiver deploys it when they want to spend.

### Build & test

```bash
cd contracts
scarb build
snforge test   # 13 tests
```

---

## SDK

```bash
cd sdk
npm install
npm run build
```

### Usage

```typescript
import {
  generateMetaAddress,
  generateStealthAddress,
  scanAnnouncements,
  registerMetaAddress,
  deployStealthAccount,
} from 'starkstealth';
import { SEPOLIA } from 'starkstealth';

// Receiver: generate and register a meta-address
const meta = generateMetaAddress(spendPrivKey, viewPrivKey);
// meta.formatted → "st:sn:0x..."
await registerMetaAddress(meta.spendPubKey, meta.viewPubKey, registryAddress, account);

// Sender: generate a stealth address and send funds
const output = generateStealthAddress(meta);
// output.stealthAddress → send ETH/STRK here
// output.ephemeralPubKey, output.viewTag → publish via announce()

// Receiver: scan for received funds
const received = await scanAnnouncements(viewPrivKey, spendPrivKey, meta.spendPubKey, registryAddress, provider);
// received[i].stealthAddress, received[i].stealthPrivKey

// Receiver: deploy stealth account and spend
const pubKey = stealthPubKeyFromPriv(received[0].stealthPrivKey);
const { address, txHash } = await deployStealthAccount(received[0].stealthPrivKey, pubKey, provider);
```

---

## Demo

A minimal Next.js app with four pages: Register, Send, Scan, Spend.

```bash
cd demo
npm install
npm run dev
# → http://localhost:3000
```

Requires ArgentX or Braavos wallet on Starknet Sepolia. Get testnet ETH from the [Starknet faucet](https://starknet-faucet.vercel.app).

---

## Cryptography

- **Curve**: stark_curve (Starknet's native elliptic curve)
- **ECDH**: `ec.starkCurve.getSharedSecret(privKey, pubKey)`
- **Hash**: Poseidon (`hash.computePoseidonHashOnElements`) — SNARK-friendly, Cairo builtin
- **View tag**: 1 byte of the shared secret hash, eliminates ~99.6% of scan work
- **Address derivation**: `hash.calculateContractAddressFromHash` with `STEALTH_ACCOUNT_CLASS_HASH`

Full specification: [spec/SRC-stealth.md](spec/SRC-stealth.md)

---

## Standard proposal

`spec/SRC-stealth.md` is a draft SRC (Starknet Request for Comment) modeled on ERC-5564. It covers:

- Stealth meta-address format (`st:sn:0x...`)
- Key derivation algorithm (Poseidon-based ECDH)
- `IStealthRegistry` Cairo interface + required events
- `IStealthAccount` interface
- View tag specification
- Security considerations

---

## Comparison to ERC-5564

| | ERC-5564 (Ethereum) | StarkStealth |
|--|--|--|
| Curve | secp256k1 | stark_curve |
| Hash | keccak256 | Poseidon |
| Stealth account | EOA (no logic) | Cairo AA (full account) |
| Paymaster support | No | Yes |
| Upgrade path | No | Yes (Cairo upgrade) |
| Counterfactual deploy | No (EOA) | Yes (native) |

---

## License

MIT
