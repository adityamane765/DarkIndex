use starknet::ContractAddress;

#[starknet::interface]
pub trait IStealthRegistry<TContractState> {
    fn register_meta_address(
        ref self: TContractState, spend_pub_key: felt252, view_pub_key: felt252,
    );
    fn update_meta_address(
        ref self: TContractState, spend_pub_key: felt252, view_pub_key: felt252,
    );
    fn get_meta_address(self: @TContractState, owner: ContractAddress) -> (felt252, felt252);
    fn is_registered(self: @TContractState, owner: ContractAddress) -> bool;
    fn announce(
        ref self: TContractState,
        stealth_address: ContractAddress,
        ephemeral_pub_key: felt252,
        view_tag: u8,
    );
}

#[starknet::contract]
pub mod StealthRegistry {
    use starknet::{ContractAddress, get_caller_address};
    use starknet::storage::{StorageMapReadAccess, StorageMapWriteAccess};
    use super::IStealthRegistry;

    #[storage]
    struct Storage {
        spend_pub_keys: starknet::storage::Map<ContractAddress, felt252>,
        view_pub_keys: starknet::storage::Map<ContractAddress, felt252>,
        registered: starknet::storage::Map<ContractAddress, bool>,
    }

    #[event]
    #[derive(Drop, starknet::Event)]
    pub enum Event {
        MetaAddressRegistered: MetaAddressRegistered,
        MetaAddressUpdated: MetaAddressUpdated,
        StealthAnnouncement: StealthAnnouncement,
    }

    #[derive(Drop, starknet::Event)]
    pub struct MetaAddressRegistered {
        #[key]
        pub owner: ContractAddress,
        pub spend_pub_key: felt252,
        pub view_pub_key: felt252,
    }

    #[derive(Drop, starknet::Event)]
    pub struct MetaAddressUpdated {
        #[key]
        pub owner: ContractAddress,
        pub spend_pub_key: felt252,
        pub view_pub_key: felt252,
    }

    // ephemeral_pub_key: x-coord of ephemeral EC point.
    // view_tag: first byte of poseidon(ECDH_shared_secret.x) — skips ~99% of
    // unrelated announcements during scanning.
    #[derive(Drop, starknet::Event)]
    pub struct StealthAnnouncement {
        #[key]
        pub stealth_address: ContractAddress,
        #[key]
        pub caller: ContractAddress,
        pub ephemeral_pub_key: felt252,
        pub view_tag: u8,
    }

    #[abi(embed_v0)]
    impl StealthRegistryImpl of IStealthRegistry<ContractState> {
        fn register_meta_address(
            ref self: ContractState, spend_pub_key: felt252, view_pub_key: felt252,
        ) {
            assert(spend_pub_key != 0, 'spend_pub_key is zero');
            assert(view_pub_key != 0, 'view_pub_key is zero');

            let caller = get_caller_address();
            assert(!self.registered.read(caller), 'Already registered');

            self.spend_pub_keys.write(caller, spend_pub_key);
            self.view_pub_keys.write(caller, view_pub_key);
            self.registered.write(caller, true);

            self.emit(MetaAddressRegistered { owner: caller, spend_pub_key, view_pub_key });
        }

        fn update_meta_address(
            ref self: ContractState, spend_pub_key: felt252, view_pub_key: felt252,
        ) {
            assert(spend_pub_key != 0, 'spend_pub_key is zero');
            assert(view_pub_key != 0, 'view_pub_key is zero');

            let caller = get_caller_address();
            assert(self.registered.read(caller), 'Not registered');

            self.spend_pub_keys.write(caller, spend_pub_key);
            self.view_pub_keys.write(caller, view_pub_key);

            self.emit(MetaAddressUpdated { owner: caller, spend_pub_key, view_pub_key });
        }

        fn get_meta_address(
            self: @ContractState, owner: ContractAddress,
        ) -> (felt252, felt252) {
            (self.spend_pub_keys.read(owner), self.view_pub_keys.read(owner))
        }

        fn is_registered(self: @ContractState, owner: ContractAddress) -> bool {
            self.registered.read(owner)
        }

        fn announce(
            ref self: ContractState,
            stealth_address: ContractAddress,
            ephemeral_pub_key: felt252,
            view_tag: u8,
        ) {
            assert(ephemeral_pub_key != 0, 'ephemeral_pub_key is zero');

            let caller = get_caller_address();
            self.emit(StealthAnnouncement { stealth_address, caller, ephemeral_pub_key, view_tag });
        }
    }
}
