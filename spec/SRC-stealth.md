# SRC-XX: Stealth Address Standard for Starknet

| Field | Value |
|-------|-------|
| SRC | XX (draft) |
| Title | Stealth Address Standard |
| Author | StarkStealth contributors |
| Status | Draft |
| Type | Standards Track |
| Category | SRC |
| Created | 2025 |
| Requires | SRC-5, SRC-6 |

---

## Abstract

This standard defines a stealth address protocol for Starknet, enabling senders to generate one-time recipient addresses without the recipient disclosing their wallet address. Only the recipient can discover and spend from their stealth addresses by scanning on-chain announcements using a private viewing key. The protocol is analogous to [ERC-5564](https://eips.ethereum.org/EIPS/eip-5564) and [ERC-6538](https://eips.ethereum.org/EIPS/eip-6538) on Ethereum, adapted natively for Starknet's stark_curve, Poseidon hash function, and Cairo account abstraction.

---

## Motivation

Every asset transfer on Starknet is publicly visible. The sender, receiver address, and amount are recorded on-chain and trivially linkable to identities. This breaks financial privacy for users who receive payments, donations, salaries, or any other funds from multiple sources.

On EVM, ERC-5564 solves this with stealth addresses over secp256k1. **Starknet has no equivalent standard**: no SRC proposal, no reference implementation, no deployed protocol. This is a gap in Starknet's privacy infrastructure.

Starknet is uniquely positioned for a *better* stealth address implementation than EVM:

1. **Native account abstraction**: A stealth address on Starknet is a full Cairo account contract, not an externally-owned account hack. The receiver gets a proper account with arbitrary logic.
2. **stark_curve**: Starknet's native elliptic curve — no bridging or wrapping needed.
3. **Poseidon hash**: SNARK-friendly, cheaper in Cairo than Pedersen or Keccak.
4. **Counterfactual deployment**: Funds can be sent to an address before the contract is deployed.

---

## Specification

The key words "MUST", "MUST NOT", "REQUIRED", "SHOULD", "RECOMMENDED" are to be interpreted as described in RFC 2119.

### 1. Stealth Meta-Address Format

A stealth meta-address encodes two public keys: a **spending key** and a **viewing key**.

```
st:sn:0x<spend_pub_key_hex><view_pub_key_hex>
```

- `st:sn:` — chain-specific prefix (`sn` = Starknet)
- Each key is the x-coordinate of a stark_curve point, encoded as a 64-character (32-byte) zero-padded hex string
- Total payload: 128 hex characters (64 spend + 64 view)

Example:
```
st:sn:0x04a9b3c2d1e0f8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c3d2e1f0a9b8c7d6e5f4a303b2a1d0c9e8f7a6b5c4d3e2f1a0b9c8d7e6f5a4b3c2d1e0f9a8b7c6d5e4f3a2b1
```

### 2. Cryptographic Scheme

**Curve**: `stark_curve` — the elliptic curve used by Starknet for all account key pairs.
- Field prime P = `3618502788666131213697322783095070105623107215331596699973092056135872020481`
- Curve order n = `3618502788666131213697322783095070105526743751716087489154079457884512865583`

**Hash function**: Poseidon (`poseidon_hash_many`) — the SNARK-friendly hash recommended for Cairo contracts.

**ECDH**: Elliptic-curve Diffie-Hellman on stark_curve using scalar multiplication.

### 3. Key Derivation Algorithm

#### 3.1 Sender (generating a stealth address)

Given recipient meta-address `(P_spend, P_view)`:

```
1. Generate random ephemeral private key:
     k  ← random felt252 in [1, n-1]
     K  = k · G                           (ephemeral public key)

2. Compute ECDH shared secret:
     S  = k · P_view                      (shared EC point)

3. Derive scalar:
     s_h = poseidon_hash_many([S.x])      (felt252)

4. Derive stealth public key:
     P_stealth = P_spend + s_h · G        (EC point addition)

5. Compute stealth address (counterfactual):
     calldata = [P_stealth.x]
     stealth_address = calculate_contract_address(
         salt      = P_stealth.x,
         class_hash = STEALTH_ACCOUNT_CLASS_HASH,
         calldata  = calldata,
         deployer  = 0,
     )

6. Compute view tag:
     view_tag = s_h mod 256               (u8, first byte of s_h)
```

#### 3.2 Receiver (scanning announcements)

Given viewing private key `k_view` and spending public key `P_spend`:

```
For each announcement (stealth_address, K_ephemeral, view_tag):

  Phase 1 — cheap filter:
    S    = k_view · K_ephemeral
    s_h  = poseidon_hash_many([S.x])
    IF (s_h mod 256) ≠ view_tag: SKIP

  Phase 2 — full verification:
    P_stealth = P_spend + s_h · G
    derived   = calculate_contract_address(P_stealth.x, STEALTH_ACCOUNT_CLASS_HASH, ...)
    IF derived ≠ stealth_address: SKIP

  → This announcement belongs to this receiver.
```

#### 3.3 Receiver (recovering spending key)

Given spending private key `k_spend` and ephemeral public key `K_ephemeral`:

```
S        = k_view · K_ephemeral
s_h      = poseidon_hash_many([S.x])
k_stealth = (k_spend + s_h) mod n
```

The receiver now holds `k_stealth`, the private key for `stealth_address`.

### 4. IStealthRegistry Interface

All compliant registry contracts MUST implement this trait:

```cairo
#[starknet::interface]
trait IStealthRegistry<TContractState> {
    /// Register the caller's stealth meta-address on-chain.
    fn register_meta_address(
        ref self: TContractState,
        spend_pub_key: felt252,
        view_pub_key: felt252,
    );

    /// Return the meta-address registered by `owner`. Returns (0, 0) if unregistered.
    fn get_meta_address(
        self: @TContractState,
        owner: starknet::ContractAddress,
    ) -> (felt252, felt252);

    /// Announce a stealth transfer. MUST be called by the sender after transferring funds.
    /// `ephemeral_pub_key`: x-coordinate of the ephemeral public key K.
    /// `view_tag`: first byte of poseidon_hash_many([shared_secret.x]).
    fn announce(
        ref self: TContractState,
        stealth_address: starknet::ContractAddress,
        ephemeral_pub_key: felt252,
        view_tag: u8,
    );
}
```

#### Required Events

```cairo
/// Emitted by announce(). Receivers scan this event.
#[derive(Drop, starknet::Event)]
struct StealthAnnouncement {
    #[key]
    stealth_address: ContractAddress,   // indexed for fast lookup
    #[key]
    caller: ContractAddress,
    ephemeral_pub_key: felt252,
    view_tag: u8,
}

/// Emitted by register_meta_address().
#[derive(Drop, starknet::Event)]
struct MetaAddressRegistered {
    #[key]
    owner: ContractAddress,
    spend_pub_key: felt252,
    view_pub_key: felt252,
}
```

### 5. IStealthAccount Interface

A stealth account contract MUST:

1. Implement SRC-6 (`__validate__`, `__execute__`, `__validate_deploy__`)
2. Accept a single constructor argument `spending_pub_key: felt252`
3. Use `spending_pub_key` as the signing key for transaction validation
4. Be deployable via a `DEPLOY_ACCOUNT` transaction type (counterfactual deployment)

The counterfactual address MUST be computed as:

```
address = calculate_contract_address(
    salt       = spending_pub_key,
    class_hash = STEALTH_ACCOUNT_CLASS_HASH,
    calldata   = [spending_pub_key],
    deployer   = 0,
)
```

This ensures the address is:
- **Deterministic**: same inputs always produce the same address
- **Unique**: different stealth transfers produce different addresses
- **Verifiable**: receivers can independently compute the expected address

### 6. View Tag Specification

The view tag is a single byte (u8) defined as:

```
view_tag = s_h mod 256
```

where `s_h = poseidon_hash_many([S.x])` and `S = ECDH(k, P)`.

**Purpose**: Receivers can check the view tag without performing full ECDH for each announcement. Since the view tag is uniformly distributed over [0, 255], it eliminates approximately 255/256 ≈ 99.6% of announcements with a single byte comparison.

Implementors SHOULD include the view tag in all announcements. Receivers SHOULD use the view tag as a fast pre-filter before performing full address derivation.

---

## Rationale

### Why Poseidon over Pedersen?

Poseidon is the recommended hash function for Cairo 1.x contracts:
- Cheaper in constraint count (fewer STARK trace cells)
- Designed specifically for algebraic field arithmetic
- Already a Cairo builtin (`poseidon_hash`)

### Why stark_curve over secp256k1?

Starknet accounts use stark_curve keys natively. Using the same curve means:
- No additional curve libraries needed
- Standard Starknet.js APIs (`ec.starkCurve`) work out of the box
- Consistent with the rest of the Starknet key infrastructure

### Why Cairo account abstraction?

On EVM, stealth "accounts" are EOAs derived from a private key — they have no logic and cannot be upgraded. On Starknet, a stealth address is a full smart contract account. This enables:
- Paymaster integration (sponsor the initial deployment)
- Multi-call transactions from the stealth address
- Future upgradeability (different signing schemes, social recovery)

### Why two separate keys (spend + view)?

Separating spend and view keys allows the receiver to:
- Share the **view key** with a watch-only service (e.g., a block explorer or a trusted indexer) without granting spending ability
- Keep the **spend key** in cold storage while scanning with the view key on a hot device

This is the same model as Zcash's viewing keys.

---

## Security Considerations

### Privacy guarantees

This standard provides **sender privacy**: the recipient's public wallet address never appears in the transaction. An observer can see that funds were sent to `stealth_address`, but cannot link that to the recipient's identity without the recipient's view key.

This standard does **not** provide:
- **Sender anonymity**: the sender's address is visible in the `announce()` call
- **Amount privacy**: the transferred amount is visible on-chain
- **Graph unlinkability** across multiple stealth addresses (an observer can link two stealth addresses to the same recipient if they hold the view key)

### Ephemeral key security

The ephemeral private key `k` MUST be generated with a cryptographically secure random number generator and MUST NOT be reused across stealth transfers. Reuse allows an observer to link two transfers to the same recipient.

### View tag false positives

The view tag provides probabilistic filtering. On average, 1/256 announcements will pass the view tag check but fail full verification. This is expected and benign — receivers MUST always perform full address derivation after a view tag match.

### Counterfactual deployment race condition

There is a theoretical window between funds being sent to a stealth address and the account being deployed, during which no one can sign transactions from it. In practice this is not exploitable — funds can only be moved by the holder of `k_stealth`, and deployment is a prerequisite for spending.

### Spend key recovery

The stealth private key `k_stealth = (k_spend + s_h) mod n` does not reveal `k_spend` to an observer (discrete log problem). However, compromise of `k_view` allows an observer to identify *which* announcements belong to the receiver (they can scan), but still not spend.

---

## Reference Implementation

- Contracts: [`contracts/src/stealth_registry.cairo`](../contracts/src/stealth_registry.cairo), [`contracts/src/stealth_account.cairo`](../contracts/src/stealth_account.cairo)
- TypeScript SDK: [`sdk/src/`](../sdk/src/) — npm package `starkstealth`
- Demo: [`demo/`](../demo/) — Next.js app (register / send / scan / spend)

Deployed on Starknet Sepolia:
- `StealthRegistry`: `0x53b27fad72dbf75570c2969af2803a3b1497aa8e090ad8b591137f75cb092f8`
- `StealthAccount` class hash: `0x38ae36cc222bb5d217bf5ae4666f9dec61a2131d6fc4d40a10f01f981d1422c`

---

## Related Work

- [ERC-5564](https://eips.ethereum.org/EIPS/eip-5564) — Stealth Address Standard (Ethereum, secp256k1)
- [ERC-6538](https://eips.ethereum.org/EIPS/eip-6538) — Stealth Meta-Address Registry (Ethereum)
- [Umbra Protocol](https://app.umbra.cash/) — ERC-5564 implementation on EVM
- [Vitalik's stealth address guide](https://vitalik.eth.limo/general/2023/01/20/stealth.html)

---

## Copyright

Copyright and related rights waived via CC0.
