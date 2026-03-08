use snforge_std::{declare, ContractClassTrait, DeclareResultTrait, start_cheat_caller_address, stop_cheat_caller_address, spy_events, EventSpyAssertionsTrait};
use starknet::ContractAddress;
use starkstealth::stealth_registry::{
    IStealthRegistryDispatcher, IStealthRegistryDispatcherTrait,
    StealthRegistry::Event,
    StealthRegistry::StealthAnnouncement,
    StealthRegistry::MetaAddressRegistered,
};

fn deploy_registry() -> (IStealthRegistryDispatcher, ContractAddress) {
    let contract = declare("StealthRegistry").unwrap().contract_class();
    let (address, _) = contract.deploy(@array![]).unwrap();
    (IStealthRegistryDispatcher { contract_address: address }, address)
}

fn alice() -> ContractAddress {
    'alice'.try_into().unwrap()
}

fn bob() -> ContractAddress {
    'bob'.try_into().unwrap()
}

fn addr(val: felt252) -> ContractAddress {
    val.try_into().unwrap()
}

// ── register_meta_address ────────────────────────────────────────────────────

#[test]
fn test_register_meta_address_stores_keys() {
    let (registry, _) = deploy_registry();
    let spend_pub: felt252 = 0x111;
    let view_pub: felt252 = 0x222;

    start_cheat_caller_address(registry.contract_address, alice());
    registry.register_meta_address(spend_pub, view_pub);
    stop_cheat_caller_address(registry.contract_address);

    let (s, v) = registry.get_meta_address(alice());
    assert(s == spend_pub, 'spend_pub_key mismatch');
    assert(v == view_pub, 'view_pub_key mismatch');
}

#[test]
fn test_register_meta_address_emits_event() {
    let (registry, contract_addr) = deploy_registry();
    let mut spy = spy_events();
    let spend_pub: felt252 = 0x333;
    let view_pub: felt252 = 0x444;

    start_cheat_caller_address(contract_addr, alice());
    registry.register_meta_address(spend_pub, view_pub);
    stop_cheat_caller_address(contract_addr);

    spy.assert_emitted(
        @array![
            (
                contract_addr,
                Event::MetaAddressRegistered(
                    MetaAddressRegistered { owner: alice(), spend_pub_key: spend_pub, view_pub_key: view_pub },
                ),
            ),
        ],
    );
}

#[test]
#[should_panic(expected: ('Already registered',))]
fn test_register_rejects_double_registration() {
    let (registry, _) = deploy_registry();
    start_cheat_caller_address(registry.contract_address, alice());
    registry.register_meta_address(0x1, 0x2);
    registry.register_meta_address(0xAA, 0xBB);
    stop_cheat_caller_address(registry.contract_address);
}

#[test]
fn test_update_meta_address() {
    let (registry, _) = deploy_registry();
    start_cheat_caller_address(registry.contract_address, alice());
    registry.register_meta_address(0x1, 0x2);
    registry.update_meta_address(0xAA, 0xBB);
    stop_cheat_caller_address(registry.contract_address);

    let (s, v) = registry.get_meta_address(alice());
    assert(s == 0xAA, 'spend_pub not updated');
    assert(v == 0xBB, 'view_pub not updated');
}

#[test]
#[should_panic(expected: ('Not registered',))]
fn test_update_rejects_unregistered() {
    let (registry, _) = deploy_registry();
    start_cheat_caller_address(registry.contract_address, alice());
    registry.update_meta_address(0x1, 0x2);
}

#[test]
fn test_is_registered() {
    let (registry, _) = deploy_registry();
    assert(!registry.is_registered(alice()), 'should be false');

    start_cheat_caller_address(registry.contract_address, alice());
    registry.register_meta_address(0x1, 0x2);
    stop_cheat_caller_address(registry.contract_address);

    assert(registry.is_registered(alice()), 'should be true');
}

#[test]
#[should_panic(expected: ('spend_pub_key is zero',))]
fn test_register_rejects_zero_spend_key() {
    let (registry, _) = deploy_registry();
    start_cheat_caller_address(registry.contract_address, alice());
    registry.register_meta_address(0, 0x1);
}

#[test]
#[should_panic(expected: ('view_pub_key is zero',))]
fn test_register_rejects_zero_view_key() {
    let (registry, _) = deploy_registry();
    start_cheat_caller_address(registry.contract_address, alice());
    registry.register_meta_address(0x1, 0);
}

// ── get_meta_address ─────────────────────────────────────────────────────────

#[test]
fn test_get_meta_address_unregistered_returns_zeros() {
    let (registry, _) = deploy_registry();
    let (s, v) = registry.get_meta_address(bob());
    assert(s == 0, 'should be 0');
    assert(v == 0, 'should be 0');
}

#[test]
fn test_get_meta_address_independent_per_caller() {
    let (registry, _) = deploy_registry();

    start_cheat_caller_address(registry.contract_address, alice());
    registry.register_meta_address(0xA1, 0xA2);
    stop_cheat_caller_address(registry.contract_address);

    start_cheat_caller_address(registry.contract_address, bob());
    registry.register_meta_address(0xB1, 0xB2);
    stop_cheat_caller_address(registry.contract_address);

    let (sa, va) = registry.get_meta_address(alice());
    let (sb, vb) = registry.get_meta_address(bob());

    assert(sa == 0xA1 && va == 0xA2, 'alice keys wrong');
    assert(sb == 0xB1 && vb == 0xB2, 'bob keys wrong');
}

// ── announce ─────────────────────────────────────────────────────────────────

#[test]
fn test_announce_emits_event() {
    let (registry, contract_addr) = deploy_registry();
    let mut spy = spy_events();
    let stealth_address: ContractAddress = addr(0xDEAD);
    let ephemeral_pub: felt252 = 0x555;
    let view_tag: u8 = 0xAB;

    start_cheat_caller_address(contract_addr, alice());
    registry.announce(stealth_address, ephemeral_pub, view_tag);
    stop_cheat_caller_address(contract_addr);

    spy.assert_emitted(
        @array![
            (
                contract_addr,
                Event::StealthAnnouncement(
                    StealthAnnouncement {
                        stealth_address,
                        caller: alice(),
                        ephemeral_pub_key: ephemeral_pub,
                        view_tag,
                    },
                ),
            ),
        ],
    );
}

#[test]
#[should_panic(expected: ('ephemeral_pub_key is zero',))]
fn test_announce_rejects_zero_ephemeral_key() {
    let (registry, _) = deploy_registry();
    start_cheat_caller_address(registry.contract_address, alice());
    registry.announce(addr(0xDEAD), 0, 0);
}

#[test]
fn test_announce_can_be_called_by_anyone() {
    let (registry, contract_addr) = deploy_registry();
    let mut spy = spy_events();

    start_cheat_caller_address(contract_addr, bob());
    registry.announce(addr(0xCAFE), 0x999, 0x01);
    stop_cheat_caller_address(contract_addr);

    spy.assert_emitted(
        @array![
            (
                contract_addr,
                Event::StealthAnnouncement(
                    StealthAnnouncement {
                        stealth_address: addr(0xCAFE),
                        caller: bob(),
                        ephemeral_pub_key: 0x999,
                        view_tag: 0x01,
                    },
                ),
            ),
        ],
    );
}
