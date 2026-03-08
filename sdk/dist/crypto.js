"use strict";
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
Object.defineProperty(exports, "__esModule", { value: true });
exports.STEALTH_ACCOUNT_CLASS_HASH = void 0;
exports.parseMetaAddress = parseMetaAddress;
exports.generateMetaAddress = generateMetaAddress;
exports.computeStealthAddress = computeStealthAddress;
exports.generateStealthAddress = generateStealthAddress;
exports.checkViewTag = checkViewTag;
exports.checkFullMatch = checkFullMatch;
exports.recoverStealthKey = recoverStealthKey;
exports.stealthPubKeyFromPriv = stealthPubKeyFromPriv;
const starknet_1 = require("starknet");
// ── Constants ────────────────────────────────────────────────────────────────
/** stark_curve order — all private keys must be reduced mod this */
const CURVE_ORDER = BigInt('0x0800000000000010ffffffffffffffffb781126dcae7b2321e66a241adc64d2f');
/**
 * Class hash of the declared StealthAccount contract on Starknet Sepolia.
 * Replace with actual value after `scarb build && starkli declare`.
 */
exports.STEALTH_ACCOUNT_CLASS_HASH = '0x38ae36cc222bb5d217bf5ae4666f9dec61a2131d6fc4d40a10f01f981d1422c';
// ── Meta-address helpers ─────────────────────────────────────────────────────
/**
 * Parse a formatted stealth meta-address string back into its components.
 * Expected format: "st:sn:0x<64-hex-spend><64-hex-view>"
 */
function parseMetaAddress(formatted) {
    const prefix = 'st:sn:0x';
    if (!formatted.startsWith(prefix)) {
        throw new Error(`Invalid stealth meta-address format: ${formatted}`);
    }
    const hex = formatted.slice(prefix.length);
    if (hex.length === 132) {
        // New format: <02or03><64spend><02or03><64view> — y-parity encoded
        const spendPubKeyFull = hex.slice(0, 66); // 1 byte prefix + 32 bytes
        const viewPubKeyFull = hex.slice(66, 132);
        const spendPubKey = '0x' + spendPubKeyFull.slice(2); // strip parity prefix
        const viewPubKey = '0x' + viewPubKeyFull.slice(2);
        return { spendPubKey, viewPubKey, formatted, spendPubKeyFull, viewPubKeyFull };
    }
    else if (hex.length === 128) {
        // Legacy format: x-coords only, no y-parity
        const spendPubKey = '0x' + hex.slice(0, 64);
        const viewPubKey = '0x' + hex.slice(64);
        return { spendPubKey, viewPubKey, formatted };
    }
    else {
        throw new Error(`Meta-address hex payload must be 128 or 132 chars, got ${hex.length}`);
    }
}
/**
 * Derive public keys from private keys and build a stealth meta-address.
 */
function generateMetaAddress(spendPrivKey, viewPrivKey) {
    const spendPubKey = starknet_1.ec.starkCurve.getStarkKey(spendPrivKey);
    const viewPubKey = starknet_1.ec.starkCurve.getStarkKey(viewPrivKey);
    // Full compressed pubkeys with correct y-parity (02 = even, 03 = odd)
    const spendPubKeyFull = Buffer.from(starknet_1.ec.starkCurve.getPublicKey(spendPrivKey, true)).toString('hex');
    const viewPubKeyFull = Buffer.from(starknet_1.ec.starkCurve.getPublicKey(viewPrivKey, true)).toString('hex');
    // Encode y-parity in formatted string: st:sn:0x<02or03><64spend><02or03><64view> (66 hex chars each)
    const formatted = `st:sn:0x${spendPubKeyFull}${viewPubKeyFull}`;
    return { spendPubKey, viewPubKey, formatted, spendPubKeyFull, viewPubKeyFull };
}
// ── Core ECDH + derivation ───────────────────────────────────────────────────
/**
 * Compute ECDH shared secret and return poseidon(shared_secret.x) as a bigint.
 *
 * getSharedSecret() returns a compressed point (33 bytes, "02/03" prefix + 32-byte x).
 * We extract the x-coordinate and hash it with Poseidon.
 */
function deriveSharedScalar(privKey, pubKey) {
    // getSharedSecret expects a compressed public key (02/03 prefix + 32-byte x)
    // Stark keys are x-coordinate only — prefix with "02" to form a valid compressed point
    const pubKeyHex = pubKey.replace(/^0x/i, '').padStart(64, '0');
    const compressedPub = '02' + pubKeyHex;
    // Returns 33-byte Uint8Array: [0x02 or 0x03, ...32-byte-x]
    const sharedPoint = starknet_1.ec.starkCurve.getSharedSecret(privKey, compressedPub);
    // Extract x-coordinate (bytes 1..33) as a hex string
    const xBytes = sharedPoint.slice(1); // 32 bytes
    const xHex = '0x' + Buffer.from(xBytes).toString('hex');
    // Poseidon hash of the x-coordinate → scalar s_h
    const s_h = starknet_1.hash.computePoseidonHashOnElements([BigInt(xHex)]);
    return BigInt(s_h);
}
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
function computeStealthAddress(stealthPubKey) {
    const constructorCalldata = starknet_1.CallData.compile({ spending_pub_key: stealthPubKey });
    return starknet_1.hash.calculateContractAddressFromHash(stealthPubKey, exports.STEALTH_ACCOUNT_CLASS_HASH, constructorCalldata, 0);
}
// ── Sender-side ──────────────────────────────────────────────────────────────
/**
 * Generate a one-time stealth address for `recipientMeta`.
 *
 * Called by the sender. Returns the stealth address to send funds to,
 * the ephemeral public key to announce on-chain, and the view tag.
 */
function generateStealthAddress(recipientMeta) {
    // 1. Random ephemeral keypair
    const ephemeralPrivKey = starknet_1.stark.randomAddress();
    const ephemeralPubKey = starknet_1.ec.starkCurve.getStarkKey(ephemeralPrivKey);
    // 2. ECDH with receiver's view key → s_h
    const s_h = deriveSharedScalar(ephemeralPrivKey, recipientMeta.viewPubKey);
    // 3. stealth_pub = spend_pub + s_h * G
    //    Load spend point with correct y-parity (from spendPubKeyFull if available)
    const G = starknet_1.ec.starkCurve.ProjectivePoint.BASE;
    const spendPointHex = recipientMeta.spendPubKeyFull
        ?? '02' + recipientMeta.spendPubKey.replace(/^0x/i, '').padStart(64, '0');
    const spendPoint = starknet_1.ec.starkCurve.ProjectivePoint.fromHex(spendPointHex);
    const shPoint = G.multiply(s_h);
    const stealthPoint = spendPoint.add(shPoint);
    const stealthPubKey = '0x' + starknet_1.num.toHex(stealthPoint.toAffine().x).replace('0x', ''); // x-coord only (Stark key)
    // 4. Counterfactual address
    const stealthAddress = computeStealthAddress(stealthPubKey);
    // 5. View tag = first byte of s_h
    const viewTag = Number(s_h & 0xffn);
    return { stealthAddress, ephemeralPubKey, viewTag, stealthPubKey };
}
// ── Receiver-side ────────────────────────────────────────────────────────────
/**
 * Quick view-tag check — avoids full ECDH for ~99% of unrelated announcements.
 * Returns true if the view tag matches (announcement *might* belong to this viewer).
 * Always follow up with checkFullMatch() when this returns true.
 */
function checkViewTag(viewPrivKey, ephemeralPubKey, viewTag) {
    const s_h = deriveSharedScalar(viewPrivKey, ephemeralPubKey);
    return Number(s_h & 0xffn) === viewTag;
}
/**
 * Full match check — re-derives the stealth address and compares.
 * Only called after checkViewTag() returns true.
 */
function checkFullMatch(viewPrivKey, spendPubKey, ephemeralPubKey, announcedStealthAddress, spendPubKeyFull) {
    const s_h = deriveSharedScalar(viewPrivKey, ephemeralPubKey);
    const G = starknet_1.ec.starkCurve.ProjectivePoint.BASE;
    // Use full compressed key (with correct y-parity) if available, else fallback to '02' prefix
    const spendPointHex = spendPubKeyFull
        ?? '02' + spendPubKey.replace(/^0x/i, '').padStart(64, '0');
    const spendPoint = starknet_1.ec.starkCurve.ProjectivePoint.fromHex(spendPointHex);
    const shPoint = G.multiply(s_h);
    const stealthPoint = spendPoint.add(shPoint);
    const stealthPubKey = '0x' + starknet_1.num.toHex(stealthPoint.toAffine().x).replace('0x', '');
    const derivedAddress = computeStealthAddress(stealthPubKey);
    return starknet_1.num.cleanHex(derivedAddress) === starknet_1.num.cleanHex(announcedStealthAddress);
}
/**
 * Recover the stealth private key for a confirmed announcement.
 *
 * stealth_priv = (spend_priv + s_h) mod curve_order
 *
 * The receiver can now sign transactions from the stealth account using
 * this private key.
 */
function recoverStealthKey(viewPrivKey, spendPrivKey, ephemeralPubKey) {
    const s_h = deriveSharedScalar(viewPrivKey, ephemeralPubKey);
    const spendPrivBig = BigInt(spendPrivKey);
    const stealthPriv = (spendPrivBig + s_h) % CURVE_ORDER;
    // Cairo's ECDSA builtin reconstructs the public key assuming even y (prefix 02).
    // If stealthPriv * G has odd y, negate the key so it maps to the same x with even y.
    const fullPub = starknet_1.ec.starkCurve.getPublicKey(starknet_1.num.toHex(stealthPriv), true);
    if (fullPub[0] === 3) {
        // Odd y — negate: use curve_order - stealthPriv instead
        return starknet_1.num.toHex(CURVE_ORDER - stealthPriv);
    }
    return starknet_1.num.toHex(stealthPriv);
}
/**
 * Derive the stealth public key from a recovered stealth private key.
 */
function stealthPubKeyFromPriv(stealthPrivKey) {
    return starknet_1.ec.starkCurve.getStarkKey(stealthPrivKey);
}
//# sourceMappingURL=crypto.js.map