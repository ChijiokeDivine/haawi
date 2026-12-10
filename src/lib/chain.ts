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

/**
 * The public RPC intermittently stalls on `eth_getTransactionCount`. The
 * explorer's JSON-RPC bridge answers it in about a second, so ask there first
 * and only fall back to the node.
 */
export async function pendingNonce(address: Address): Promise<number | null> {
  const explorer = env.QDAY_EXPLORER_URL;
  if (explorer) {
    try {
      const response = await fetch(`${explorer}/api/eth-rpc`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "eth_getTransactionCount",
          params: [address, "pending"],
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(5_000),
      });
      if (response.ok) {
        const data = (await response.json()) as { result?: unknown };
        const parsed =
          typeof data.result === "string"
            ? Number.parseInt(data.result, 16)
            : Number.NaN;
        if (Number.isInteger(parsed) && parsed >= 0) return parsed;
      }
    } catch {
      // Fall through to the node.
    }
  }

  try {
    return await publicClient.getTransactionCount({
      address,
      blockTag: "pending",
    });
  } catch {
    return null;
  }
}

let relayQueue: Promise<unknown> = Promise.resolve();

/** Serializes relayer submissions so two grants never reuse a nonce. */
export function withRelayLock<T>(task: () => Promise<T>): Promise<T> {
  const run = relayQueue.then(task, task);
  relayQueue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

export function explorerTx(hash: string): string | null {
  return env.QDAY_EXPLORER_URL ? `${env.QDAY_EXPLORER_URL}/tx/${hash}` : null;
}

export function explorerAddress(address: Address): string | null {
  return env.QDAY_EXPLORER_URL ? `${env.QDAY_EXPLORER_URL}/address/${address}` : null;
}
