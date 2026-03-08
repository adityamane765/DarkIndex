/**
 * StarkStealth Registry — contract interaction wrappers
 *
 * Wraps StealthRegistry.cairo calls:
 *   - registerMetaAddress()
 *   - getMetaAddress()
 *   - announce()
 *
 * And StealthAccount counterfactual deployment:
 *   - deployStealthAccount()
 */
import { Account, RpcProvider } from 'starknet';
import type { StealthMetaAddress } from './types.js';
/**
 * Register your stealth meta-address on-chain.
 * The caller's address is mapped to (spendPubKey, viewPubKey).
 * Returns the transaction hash.
 */
export declare function registerMetaAddress(spendPubKey: string, viewPubKey: string, registryAddress: string, account: Account): Promise<string>;
/**
 * Update an existing stealth meta-address on-chain.
 * Only callable if already registered. Returns the transaction hash.
 */
export declare function updateMetaAddress(spendPubKey: string, viewPubKey: string, registryAddress: string, account: Account): Promise<string>;
/**
 * Look up the stealth meta-address registered by `owner`.
 * Returns null if the owner has not registered.
 */
export declare function getMetaAddress(owner: string, registryAddress: string, provider: RpcProvider): Promise<StealthMetaAddress | null>;
/**
 * Announce a stealth send on-chain.
 * Call this after transferring funds to the stealth address.
 * Returns the transaction hash.
 */
export declare function announce(stealthAddress: string, ephemeralPubKey: string, viewTag: number, registryAddress: string, account: Account): Promise<string>;
/**
 * Deploy the StealthAccount contract at the counterfactual stealth address.
 *
 * The address must already be funded (the sender transferred funds there).
 * The receiver calls this to make the account usable for outbound transactions.
 *
 * Uses the DeployAccount transaction type — no external deployer needed.
 */
export declare function deployStealthAccount(stealthPrivKey: string, stealthPubKey: string, provider: RpcProvider): Promise<{
    address: string;
    txHash: string;
}>;
/**
 * Check if a stealth account is already deployed on-chain.
 */
export declare function isStealthAccountDeployed(stealthAddress: string, provider: RpcProvider): Promise<boolean>;
//# sourceMappingURL=registry.d.ts.map