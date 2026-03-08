/**
 * Deployed contract addresses.
 * Updated after `scarb build && starkli declare && starkli deploy` on Sepolia.
 */
export declare const SEPOLIA: {
    /** Deployed StealthRegistry contract address */
    readonly REGISTRY: "0x53b27fad72dbf75570c2969af2803a3b1497aa8e090ad8b591137f75cb092f8";
    /** Declared StealthAccount class hash */
    readonly STEALTH_ACCOUNT_CLASS_HASH: "0x38ae36cc222bb5d217bf5ae4666f9dec61a2131d6fc4d40a10f01f981d1422c";
    /** Starknet Sepolia RPC */
    readonly RPC_URL: "https://starknet-sepolia.g.alchemy.com/starknet/version/rpc/v0_10/cf52O0RwFy1mEB0uoYsel";
};
export declare const MAINNET: {
    readonly REGISTRY: string;
    readonly STEALTH_ACCOUNT_CLASS_HASH: string;
    readonly RPC_URL: "https://starknet-mainnet.public.blastapi.io/rpc/v0_7";
};
//# sourceMappingURL=addresses.d.ts.map