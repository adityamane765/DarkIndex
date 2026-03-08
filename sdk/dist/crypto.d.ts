/**
 * StarkStealth core cryptography
 *
 * All key derivation uses:
 *   - Curve: stark_curve (Starknet's native curve)
 *   - ECDH:  ec.starkCurve.getSharedSecret()
 *   - Hash:  poseidonHashMany() — SNARK-friendly, recommended for Cairo
 *
 * Key derivation flow:
 *   SENDER:
 *     k          = random ephemeral private key
 *     K          = k * G                              (ephemeral pubkey)
 *     S          = k * view_pub                       (ECDH shared secret point)
 *     s_h        = poseidon(S.x)                      (scalar)
 *     stealth_pub = spend_pub + s_h * G               (point addition)
 *     address    = counterfactual deploy address of StealthAccount(stealth_pub)
 *     view_tag   = Number(s_h & 0xFFn)                (first byte, scan optimization)
 *
 *   RECEIVER (scanning):
 *     S    = view_priv * ephemeral_pub                (ECDH — same shared secret)
 *     s_h  = poseidon(S.x)
 *     check: view_tag === Number(s_h & 0xFFn)         (cheap filter, skip if mismatch)
 *     derived_addr = counterfactual(spend_pub + s_h*G)
 *     check: derived_addr === announcement.stealthAddress
 *
 *   RECEIVER (spending):
 *     stealth_priv = (spend_priv + s_h) mod curve_order
 */
import type { StealthMetaAddress, StealthOutput } from './types.js';
/**
 * Class hash of the declared StealthAccount contract on Starknet Sepolia.
 * Replace with actual value after `scarb build && starkli declare`.
 */
export declare const STEALTH_ACCOUNT_CLASS_HASH = "0x38ae36cc222bb5d217bf5ae4666f9dec61a2131d6fc4d40a10f01f981d1422c";
/**
 * Parse a formatted stealth meta-address string back into its components.
 * Expected format: "st:sn:0x<64-hex-spend><64-hex-view>"
 */
export declare function parseMetaAddress(formatted: string): StealthMetaAddress;
/**
 * Derive public keys from private keys and build a stealth meta-address.
 */
export declare function generateMetaAddress(spendPrivKey: string, viewPrivKey: string): StealthMetaAddress;
/**
 * Compute the counterfactual stealth address for a given stealth public key.
 *
 * The address is derived identically on-chain and off-chain using:
 *   calculateContractAddressFromHash(
 *     salt       = stealthPubKey,
 *     classHash  = STEALTH_ACCOUNT_CLASS_HASH,
 *     calldata   = [stealthPubKey],   // constructor arg
 *     deployer   = 0,
 *   )
 */
export declare function computeStealthAddress(stealthPubKey: string): string;
/**
 * Generate a one-time stealth address for `recipientMeta`.
 *
 * Called by the sender. Returns the stealth address to send funds to,
 * the ephemeral public key to announce on-chain, and the view tag.
 */
export declare function generateStealthAddress(recipientMeta: StealthMetaAddress): StealthOutput;
/**
 * Quick view-tag check — avoids full ECDH for ~99% of unrelated announcements.
 * Returns true if the view tag matches (announcement *might* belong to this viewer).
 * Always follow up with checkFullMatch() when this returns true.
 */
export declare function checkViewTag(viewPrivKey: string, ephemeralPubKey: string, viewTag: number): boolean;
/**
 * Full match check — re-derives the stealth address and compares.
 * Only called after checkViewTag() returns true.
 */
export declare function checkFullMatch(viewPrivKey: string, spendPubKey: string, ephemeralPubKey: string, announcedStealthAddress: string, spendPubKeyFull?: string): boolean;
/**
 * Recover the stealth private key for a confirmed announcement.
 *
 * stealth_priv = (spend_priv + s_h) mod curve_order
 *
 * The receiver can now sign transactions from the stealth account using
 * this private key.
 */
export declare function recoverStealthKey(viewPrivKey: string, spendPrivKey: string, ephemeralPubKey: string): string;
/**
 * Derive the stealth public key from a recovered stealth private key.
 */
export declare function stealthPubKeyFromPriv(stealthPrivKey: string): string;
//# sourceMappingURL=crypto.d.ts.map