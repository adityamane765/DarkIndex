/**
 * StarkStealth Scanner — scan announcements to find funds belonging to a receiver
 *
 * Algorithm (two-phase, matching ERC-5564 pattern):
 *   Phase 1 — View tag filter (cheap):
 *     For each announcement, compute poseidon(ECDH(view_priv, ephemeral_pub).x).
 *     If first byte != announcement.view_tag → skip (saves ~99% of full ECDH).
 *
 *   Phase 2 — Full match (only for view_tag hits):
 *     Recompute stealth address from (view_priv, spend_pub, ephemeral_pub).
 *     If derived address == announcement.stealth_address → this belongs to us.
 *
 * Event pagination uses provider.getEvents() with continuation_token.
 */
import { RpcProvider } from 'starknet';
import type { Announcement, ReceivedStealth } from './types.js';
/**
 * Scan all StealthAnnouncement events and return those belonging to the receiver.
 *
 * @param viewPrivKey   Receiver's view private key
 * @param spendPrivKey  Receiver's spend private key (needed to recover stealth key)
 * @param spendPubKey   Receiver's spend public key (used in address derivation check)
 * @param registryAddress  Deployed StealthRegistry contract address
 * @param provider      RPC provider connected to Starknet Sepolia or mainnet
 * @param fromBlock     Scan from this block onward (use a checkpoint to speed up re-scans)
 */
export declare function scanAnnouncements(viewPrivKey: string, spendPrivKey: string, spendPubKey: string, registryAddress: string, provider: RpcProvider, fromBlock?: number): Promise<ReceivedStealth[]>;
/**
 * Lightweight variant: scan with only the view key (no spend key).
 * Returns announcements that pass both view tag and full address check,
 * but does NOT recover the private key (spend key not available).
 * Useful for "watch-only" balance checking.
 */
export declare function scanAnnouncementsViewOnly(viewPrivKey: string, spendPubKey: string, registryAddress: string, provider: RpcProvider, fromBlock?: number): Promise<Announcement[]>;
//# sourceMappingURL=scanner.d.ts.map