import { RpcProvider } from 'starknet';
import { SEPOLIA } from 'starkstealth';

export const provider = new RpcProvider({ nodeUrl: SEPOLIA.RPC_URL });

export const REGISTRY_ADDRESS = SEPOLIA.REGISTRY;
