"use strict";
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
Object.defineProperty(exports, "__esModule", { value: true });
exports.MAINNET = exports.SEPOLIA = exports.scanAnnouncementsViewOnly = exports.scanAnnouncements = exports.isStealthAccountDeployed = exports.deployStealthAccount = exports.announce = exports.getMetaAddress = exports.updateMetaAddress = exports.registerMetaAddress = exports.STEALTH_ACCOUNT_CLASS_HASH = exports.computeStealthAddress = exports.stealthPubKeyFromPriv = exports.recoverStealthKey = exports.checkFullMatch = exports.checkViewTag = exports.generateStealthAddress = exports.parseMetaAddress = exports.generateMetaAddress = void 0;
// Crypto
var crypto_js_1 = require("./crypto.js");
Object.defineProperty(exports, "generateMetaAddress", { enumerable: true, get: function () { return crypto_js_1.generateMetaAddress; } });
Object.defineProperty(exports, "parseMetaAddress", { enumerable: true, get: function () { return crypto_js_1.parseMetaAddress; } });
Object.defineProperty(exports, "generateStealthAddress", { enumerable: true, get: function () { return crypto_js_1.generateStealthAddress; } });
Object.defineProperty(exports, "checkViewTag", { enumerable: true, get: function () { return crypto_js_1.checkViewTag; } });
Object.defineProperty(exports, "checkFullMatch", { enumerable: true, get: function () { return crypto_js_1.checkFullMatch; } });
Object.defineProperty(exports, "recoverStealthKey", { enumerable: true, get: function () { return crypto_js_1.recoverStealthKey; } });
Object.defineProperty(exports, "stealthPubKeyFromPriv", { enumerable: true, get: function () { return crypto_js_1.stealthPubKeyFromPriv; } });
Object.defineProperty(exports, "computeStealthAddress", { enumerable: true, get: function () { return crypto_js_1.computeStealthAddress; } });
Object.defineProperty(exports, "STEALTH_ACCOUNT_CLASS_HASH", { enumerable: true, get: function () { return crypto_js_1.STEALTH_ACCOUNT_CLASS_HASH; } });
// Registry / contract interactions
var registry_js_1 = require("./registry.js");
Object.defineProperty(exports, "registerMetaAddress", { enumerable: true, get: function () { return registry_js_1.registerMetaAddress; } });
Object.defineProperty(exports, "updateMetaAddress", { enumerable: true, get: function () { return registry_js_1.updateMetaAddress; } });
Object.defineProperty(exports, "getMetaAddress", { enumerable: true, get: function () { return registry_js_1.getMetaAddress; } });
Object.defineProperty(exports, "announce", { enumerable: true, get: function () { return registry_js_1.announce; } });
Object.defineProperty(exports, "deployStealthAccount", { enumerable: true, get: function () { return registry_js_1.deployStealthAccount; } });
Object.defineProperty(exports, "isStealthAccountDeployed", { enumerable: true, get: function () { return registry_js_1.isStealthAccountDeployed; } });
// Scanner
var scanner_js_1 = require("./scanner.js");
Object.defineProperty(exports, "scanAnnouncements", { enumerable: true, get: function () { return scanner_js_1.scanAnnouncements; } });
Object.defineProperty(exports, "scanAnnouncementsViewOnly", { enumerable: true, get: function () { return scanner_js_1.scanAnnouncementsViewOnly; } });
// Deployed addresses
var addresses_js_1 = require("./addresses.js");
Object.defineProperty(exports, "SEPOLIA", { enumerable: true, get: function () { return addresses_js_1.SEPOLIA; } });
Object.defineProperty(exports, "MAINNET", { enumerable: true, get: function () { return addresses_js_1.MAINNET; } });
//# sourceMappingURL=index.js.map