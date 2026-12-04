import {
  createPublicClient,
  createWalletClient,
  defineChain,
  http,
  type Address,
  type Hex,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { env } from "./env";

const blockExplorers = env.QDAY_EXPLORER_URL
  ? {
      default: {
        name: `${env.QDAY_NETWORK_NAME} Explorer`,
        url: env.QDAY_EXPLORER_URL,
      },
    }
  : undefined;

export const chain = defineChain({
  id: env.QDAY_CHAIN_ID,
  name: env.QDAY_NETWORK_NAME,
  nativeCurrency: {
    name: env.QDAY_NATIVE_SYMBOL,
    symbol: env.QDAY_NATIVE_SYMBOL,
    decimals: 18,
  },
  rpcUrls: {
    default: { http: [env.QDAY_RPC_URL] },
  },
  blockExplorers,
  testnet: true,
});

export const publicClient = createPublicClient({
  chain,
  transport: http(env.QDAY_RPC_URL),
  cacheTime: 0,
  pollingInterval: 2_000,
});

export function getRelayer() {
  const key = env.RELAYER_PRIVATE_KEY?.trim();
  if (!key || !/^0x[0-9a-fA-F]{64}$/.test(key)) return null;

  const account = privateKeyToAccount(key as Hex);
  const wallet = createWalletClient({
    account,
    chain,
    transport: http(env.QDAY_RPC_URL),
  });

  return { account, wallet };
}

export function explorerTx(hash: string): string | null {
  return env.QDAY_EXPLORER_URL ? `${env.QDAY_EXPLORER_URL}/tx/${hash}` : null;
}

export function explorerAddress(address: Address): string | null {
  return env.QDAY_EXPLORER_URL ? `${env.QDAY_EXPLORER_URL}/address/${address}` : null;
}
