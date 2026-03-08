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

import { RpcProvider, hash, num, ec } from 'starknet';
import { checkViewTag, checkFullMatch, recoverStealthKey, stealthPubKeyFromPriv } from './crypto.js';
import type { Announcement, ReceivedStealth } from './types.js';

// Selector for the StealthAnnouncement event
// keccak("StealthAnnouncement") — used as the event key filter
const STEALTH_ANNOUNCEMENT_KEY = hash.getSelectorFromName('StealthAnnouncement');

const CHUNK_SIZE = 100;

// ── Raw event fetching ───────────────────────────────────────────────────────

/**
 * Fetch all StealthAnnouncement events from the registry, paginated.
 */
async function fetchAllAnnouncements(
  registryAddress: string,
  provider: RpcProvider,
  fromBlock: number = 0,
): Promise<Announcement[]> {
  const announcements: Announcement[] = [];
  let continuationToken: string | undefined = undefined;
  let isFirstPage = true;

  while (isFirstPage || continuationToken !== undefined) {
    isFirstPage = false;

    const eventsPage = await provider.getEvents({
      address: registryAddress,
      keys: [[STEALTH_ANNOUNCEMENT_KEY]],
      from_block: { block_number: fromBlock },
      to_block: 'latest',
      chunk_size: CHUNK_SIZE,
      ...(continuationToken ? { continuation_token: continuationToken } : {}),
    });

    for (const event of eventsPage.events) {
      // Event keys: [selector, stealth_address, caller]
      // Event data: [ephemeral_pub_key, view_tag]
      const stealthAddress = num.toHex(event.keys[1]);
      const caller = num.toHex(event.keys[2]);
      const ephemeralPubKey = num.toHex(event.data[0]);
      const viewTag = Number(BigInt(event.data[1]));

      announcements.push({
        stealthAddress,
        ephemeralPubKey,
        viewTag,
        caller,
        blockNumber: Number(event.block_number),
        txHash: event.transaction_hash,
      });
    }

    continuationToken = eventsPage.continuation_token ?? undefined;
  }

  return announcements;
}

// ── Main scanner ─────────────────────────────────────────────────────────────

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
export async function scanAnnouncements(
  viewPrivKey: string,
  spendPrivKey: string,
  spendPubKey: string,
  registryAddress: string,
  provider: RpcProvider,
  fromBlock: number = 0,
): Promise<ReceivedStealth[]> {
  const allAnnouncements = await fetchAllAnnouncements(registryAddress, provider, fromBlock);

  // Full compressed spend pubkey with correct y-parity (avoids '02' prefix assumption)
  const spendPubKeyFull = Buffer.from(ec.starkCurve.getPublicKey(spendPrivKey, true)).toString('hex');

  const received: ReceivedStealth[] = [];

  for (const announcement of allAnnouncements) {
    // Phase 1: cheap view tag check
    let tagMatch: boolean;
    try {
      tagMatch = checkViewTag(viewPrivKey, announcement.ephemeralPubKey, announcement.viewTag);
    } catch {
      // Invalid ephemeral key — skip
      continue;
    }
    if (!tagMatch) continue;

    // Phase 2: full address derivation check
    let fullMatch: boolean;
    try {
      fullMatch = checkFullMatch(
        viewPrivKey,
        spendPubKey,
        announcement.ephemeralPubKey,
        announcement.stealthAddress,
        spendPubKeyFull,
      );
    } catch {
      continue;
    }
    if (!fullMatch) continue;

    // This announcement belongs to us — recover the spending key
    const stealthPrivKey = recoverStealthKey(
      viewPrivKey,
      spendPrivKey,
      announcement.ephemeralPubKey,
    );
    const stealthPubKey = stealthPubKeyFromPriv(stealthPrivKey);

    received.push({
      announcement,
      stealthAddress: announcement.stealthAddress,
      stealthPrivKey,
      stealthPubKey,
    });
  }

  return received;
}

/**
 * Lightweight variant: scan with only the view key (no spend key).
 * Returns announcements that pass both view tag and full address check,
 * but does NOT recover the private key (spend key not available).
 * Useful for "watch-only" balance checking.
 */
export async function scanAnnouncementsViewOnly(
  viewPrivKey: string,
  spendPubKey: string,
  registryAddress: string,
  provider: RpcProvider,
  fromBlock: number = 0,
): Promise<Announcement[]> {
  const allAnnouncements = await fetchAllAnnouncements(registryAddress, provider, fromBlock);

  const matched: Announcement[] = [];

  for (const announcement of allAnnouncements) {
    try {
      if (!checkViewTag(viewPrivKey, announcement.ephemeralPubKey, announcement.viewTag)) continue;
      if (!checkFullMatch(viewPrivKey, spendPubKey, announcement.ephemeralPubKey, announcement.stealthAddress)) continue;
      matched.push(announcement);
    } catch {
      continue;
    }
  }

  return matched;
}
