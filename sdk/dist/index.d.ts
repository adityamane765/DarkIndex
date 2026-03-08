/**
 * starkstealth — Stealth address SDK for Starknet
 *
 * Usage (sender):
 *   const meta = parseMetaAddress('st:sn:0x...');
 *   const { stealthAddress, ephemeralPubKey, viewTag } = generateStealthAddress(meta);
 *   // transfer ETH/STRK to stealthAddress
 *   await announce(stealthAddress, ephemeralPubKey, viewTag, REGISTRY, senderAccount);
 *
 * Usage (receiver — register):
 *   const meta = generateMetaAddress(spendPrivKey, viewPrivKey);
 *   await registerMetaAddress(meta.spendPubKey, meta.viewPubKey, REGISTRY, account);
 *
 * Usage (receiver — scan):
 *   const received = await scanAnnouncements(viewPrivKey, spendPrivKey, spendPubKey, REGISTRY, provider);
 *
 * Usage (receiver — spend):
 *   const { stealthPrivKey, stealthPubKey, stealthAddress } = received[0];
 *   await deployStealthAccount(stealthPrivKey, stealthPubKey, provider); // if not deployed
 *   const stealthAccount = new Account(provider, stealthAddress, stealthPrivKey);
 *   await stealthAccount.execute([{ contractAddress: tokenAddr, entrypoint: 'transfer', calldata: [...] }]);
 */
export type { StealthMetaAddress, StealthOutput, Announcement, ReceivedStealth, } from './types.js';
export { generateMetaAddress, parseMetaAddress, generateStealthAddress, checkViewTag, checkFullMatch, recoverStealthKey, stealthPubKeyFromPriv, computeStealthAddress, STEALTH_ACCOUNT_CLASS_HASH, } from './crypto.js';
export { registerMetaAddress, updateMetaAddress, getMetaAddress, announce, deployStealthAccount, isStealthAccountDeployed, } from './registry.js';
export { scanAnnouncements, scanAnnouncementsViewOnly, } from './scanner.js';
export { SEPOLIA, MAINNET } from './addresses.js';
//# sourceMappingURL=index.d.ts.map