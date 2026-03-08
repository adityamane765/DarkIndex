/// StarkStealth Account Contract
///
/// A stealth address IS a Cairo account. Deployed at the one-time stealth address.
/// The receiver recovers the stealth private key off-chain and uses it to sign.
///
/// Derivation (off-chain in SDK):
///   stealth_pub  = spend_pub + poseidon(ECDH(ephemeral_priv, view_pub).x) * G
///   stealth_priv = (spend_priv + poseidon(ECDH(view_priv, ephemeral_pub).x)) mod n
///
/// Declared once on Sepolia. class_hash embedded in SDK for counterfactual addresses.

#[starknet::contract(account)]
pub mod StealthAccount {
    use openzeppelin_account::AccountComponent;
    use openzeppelin_introspection::src5::SRC5Component;

    component!(path: AccountComponent, storage: account, event: AccountEvent);
    component!(path: SRC5Component, storage: src5, event: SRC5Event);

    #[abi(embed_v0)]
    impl AccountMixinImpl = AccountComponent::AccountMixinImpl<ContractState>;
    impl AccountInternalImpl = AccountComponent::InternalImpl<ContractState>;

    #[storage]
    struct Storage {
        #[substorage(v0)]
        account: AccountComponent::Storage,
        #[substorage(v0)]
        src5: SRC5Component::Storage,
    }

    #[event]
    #[derive(Drop, starknet::Event)]
    enum Event {
        #[flat]
        AccountEvent: AccountComponent::Event,
        #[flat]
        SRC5Event: SRC5Component::Event,
    }

    /// spending_pub_key: the stealth public key (spend_pub + s_h * G).
    /// Salt in calculateContractAddressFromHash MUST equal spending_pub_key.
    #[constructor]
    fn constructor(ref self: ContractState, spending_pub_key: felt252) {
        self.account.initializer(spending_pub_key);
    }
}
