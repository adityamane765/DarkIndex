/**
 * A stealth meta-address encodes both the spend and view public keys.
 * Format: st:sn:0x<64-hex-spend><64-hex-view>
 *
 * Analogous to the stealth meta-address in ERC-5564 but using Starknet
 * stark_curve keys (felt252 values, 32 bytes each).
 */
export interface StealthMetaAddress {
    /** felt252 hex string — spending public key (x-coordinate only) */
    spendPubKey: string;
    /** felt252 hex string — viewing public key (x-coordinate only) */
    viewPubKey: string;
    /** Human-readable format: "st:sn:0x<spend><view>" */
    formatted: string;
    /** Full 33-byte compressed spend public key hex (with correct 02/03 y-parity prefix) */
    spendPubKeyFull?: string;
    /** Full 33-byte compressed view public key hex (with correct 02/03 y-parity prefix) */
    viewPubKeyFull?: string;
}
/**
 * Output of generateStealthAddress().
 * Contains everything the sender needs: where to send funds and what to announce.
 */
export interface StealthOutput {
    /** The one-time account address to send funds to (counterfactual — not deployed yet) */
    stealthAddress: string;
    /** felt252 hex — x-coordinate of the ephemeral public key, published on-chain */
    ephemeralPubKey: string;
    /** u8 — first byte of poseidon(shared_secret.x), used to skip unrelated announcements */
    viewTag: number;
    /** felt252 hex — stealth public key (spend_pub + s_h * G), used as constructor arg */
    stealthPubKey: string;
}
/**
 * A parsed StealthAnnouncement event from the registry contract.
 */
export interface Announcement {
    /** The one-time stealth address */
    stealthAddress: string;
    /** felt252 hex — ephemeral public key published by sender */
    ephemeralPubKey: string;
    /** u8 — view tag for fast scanning */
    viewTag: number;
    /** Who called announce() */
    caller: string;
    /** Block this announcement appeared in */
    blockNumber: number;
    /** Transaction hash */
    txHash: string;
}
/**
 * A stealth address confirmed to belong to the scanning receiver,
 * along with the recovered private key needed to spend from it.
 */
export interface ReceivedStealth {
    announcement: Announcement;
    /** The one-time address */
    stealthAddress: string;
    /** Recovered private key — spend_priv + s_h mod curve_order */
    stealthPrivKey: string;
    /** Derived public key */
    stealthPubKey: string;
}
//# sourceMappingURL=types.d.ts.map