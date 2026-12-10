"use client";

import {
  createPublicClient,
  defineChain,
  encodeFunctionData,
  http,
  parseSignature,
  type Address,
  type Hex,
} from "viem";
import { fundAbi, erc20Abi } from "@/lib/abis";
import type { GrantTypedData, TxPayload } from "./types";

export const CHAIN_ID = Number(process.env.NEXT_PUBLIC_QDAY_CHAIN_ID ?? 44005);
export const CHAIN_ID_HEX = `0x${CHAIN_ID.toString(16)}`;
export const RPC_URL =
  process.env.NEXT_PUBLIC_QDAY_RPC_URL ?? "https://rpc-test.qday.info";
export const EXPLORER_URL =
  process.env.NEXT_PUBLIC_QDAY_EXPLORER_URL ?? "https://explorer-test.qday.info";
export const FAUCET_URL =
  process.env.NEXT_PUBLIC_QDAY_FAUCET_URL ?? "https://faucet.qday.info";
export const NATIVE_SYMBOL =
  process.env.NEXT_PUBLIC_QDAY_NATIVE_SYMBOL ?? "tQDAY";
export const NETWORK_NAME =
  process.env.NEXT_PUBLIC_QDAY_NETWORK ?? "QDay Aevum Testnet";
export const TUSD8_ADDRESS = (process.env.NEXT_PUBLIC_TUSD8_ADDRESS ??
  "0x456569838f1d43009A91ebA4263147Afd7233483") as Address;
export const TUSD8_DECIMALS = 6;

export const aevum = defineChain({
  id: CHAIN_ID,
  name: NETWORK_NAME,
  nativeCurrency: { name: NATIVE_SYMBOL, symbol: NATIVE_SYMBOL, decimals: 18 },
  rpcUrls: { default: { http: [RPC_URL] } },
  blockExplorers: {
    default: { name: "Aevum Explorer", url: EXPLORER_URL },
  },
  testnet: true,
});

export const readClient = createPublicClient({
  chain: aevum,
  transport: http(RPC_URL),
  pollingInterval: 1_000,
});

/**
 * RPC endpoint we register in the user's wallet.
 *
 * The public Aevum endpoint intermittently stalls on `eth_getTransactionCount`,
 * which every wallet calls before showing a confirmation. `/api/rpc` proxies
 * the chain but answers the chain id locally and the nonce from a fast index,
 * so confirmation windows open immediately.
 *
 * Wallets reject plain-http endpoints unless they are local, so fall back to
 * the public RPC when the app is served over http from a remote host.
 */
export function walletRpcUrl(): string {
  if (typeof window === "undefined") return RPC_URL;
  const { protocol, hostname, origin } = window.location;
  const isLocal =
    hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
  return protocol === "https:" || isLocal ? `${origin}/api/rpc` : RPC_URL;
}

function aevumChainParams() {
  return {
    chainId: CHAIN_ID_HEX,
    chainName: NETWORK_NAME,
    nativeCurrency: { name: NATIVE_SYMBOL, symbol: NATIVE_SYMBOL, decimals: 18 },
    rpcUrls: [walletRpcUrl()],
    blockExplorerUrls: [EXPLORER_URL],
  };
}

type RequestArguments = { method: string; params?: unknown[] | object };

export interface Eip1193Provider {
  request(args: RequestArguments): Promise<unknown>;
  on?(event: string, handler: (...args: unknown[]) => void): void;
  removeListener?(event: string, handler: (...args: unknown[]) => void): void;
}

declare global {
  interface Window {
    ethereum?: Eip1193Provider;
  }
}

export function getProvider(): Eip1193Provider | null {
  if (typeof window === "undefined") return null;
  return window.ethereum ?? null;
}

export function chainIdFromHex(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const parsed = Number.parseInt(value, 16);
  return Number.isFinite(parsed) ? parsed : null;
}

export function walletErrorMessage(error: unknown): string {
  if (!error) return "Something went wrong.";
  const record = error as { code?: number; message?: string; shortMessage?: string };
  if (record.code === 4001) return "Request rejected in your wallet.";
  if (record.code === -32002) return "Your wallet already has a pending request.";
  if (record.code === 4902) return "QDay Aevum is not added to your wallet yet.";
  const message = record.shortMessage ?? record.message ?? String(error);
  if (/user rejected/i.test(message)) return "Request rejected in your wallet.";
  if (/insufficient funds/i.test(message)) {
    return `Not enough ${NATIVE_SYMBOL} for gas. Use the Aevum faucet.`;
  }
  return message.length > 180 ? `${message.slice(0, 177)}…` : message;
}

export async function requestAccounts(): Promise<Address[]> {
  const provider = getProvider();
  if (!provider) {
    throw new Error(
      "No browser wallet detected. Install MetaMask or another injected wallet."
    );
  }
  const accounts = (await provider.request({
    method: "eth_requestAccounts",
  })) as Address[];
  return accounts ?? [];
}

export async function readAccounts(): Promise<Address[]> {
  const provider = getProvider();
  if (!provider) return [];
  const accounts = (await provider.request({ method: "eth_accounts" })) as Address[];
  return accounts ?? [];
}

export async function readChainId(): Promise<number | null> {
  const provider = getProvider();
  if (!provider) return null;
  return chainIdFromHex(await provider.request({ method: "eth_chainId" }));
}

export async function addAevumChain(): Promise<void> {
  const provider = getProvider();
  if (!provider) throw new Error("No browser wallet detected.");
  await provider.request({
    method: "wallet_addEthereumChain",
    params: [aevumChainParams()],
  });
}

/**
 * Makes the wallet use the fast RPC proxy.
 *
 * MetaMask treats `wallet_addEthereumChain` for an already-known chain as an
 * update: it resolves silently when the RPC already matches, and asks once
 * when it differs. Calling this when the wallet is connected moves that
 * one-time prompt out of the deploy/sign step.
 */
export async function ensureFastRpc(): Promise<boolean> {
  if (!fastRpcPromise) {
    fastRpcPromise = runEnsureFastRpc().finally(() => {
      fastRpcPromise = null;
    });
  }
  return fastRpcPromise;
}

let fastRpcPromise: Promise<boolean> | null = null;

async function runEnsureFastRpc(): Promise<boolean> {
  const provider = getProvider();
  if (!provider) return false;
  if (walletRpcUrl() === RPC_URL) return false;
  try {
    if ((await readChainId()) !== CHAIN_ID) return false;
    await provider.request({
      method: "wallet_addEthereumChain",
      params: [aevumChainParams()],
    });
    return true;
  } catch {
    // Declined or unsupported; the chain still works on its existing RPC.
    return false;
  }
}

export async function switchToAevum(): Promise<void> {
  const provider = getProvider();
  if (!provider) throw new Error("No browser wallet detected.");
  const current = await readChainId();
  if (current === CHAIN_ID) return;
  try {
    await provider.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: CHAIN_ID_HEX }],
    });
  } catch (error) {
    const code = (error as { code?: number }).code;
    if (code === 4902) {
      await addAevumChain();
      return;
    }
    throw error;
  }
}

export async function signGrantTypedData(
  account: Address,
  typedData: GrantTypedData
): Promise<Hex> {
  const provider = getProvider();
  if (!provider) throw new Error("No browser wallet detected.");
  const domainTypes = [
    { name: "name", type: "string" },
    { name: "version", type: "string" },
    { name: "chainId", type: "uint256" },
    { name: "verifyingContract", type: "address" },
  ];
  const payload = {
    types: { EIP712Domain: domainTypes, ...typedData.types },
    primaryType: typedData.primaryType,
    domain: typedData.domain,
    message: typedData.message,
  };
  return (await provider.request({
    method: "eth_signTypedData_v4",
    params: [account, JSON.stringify(payload)],
  })) as Hex;
}

export async function sendTransaction(
  account: Address,
  tx: TxPayload
): Promise<Hex> {
  const provider = getProvider();
  if (!provider) throw new Error("No browser wallet detected.");
  return (await provider.request({
    method: "eth_sendTransaction",
    params: [
      {
        from: account,
        to: tx.to,
        data: tx.data,
        value: tx.value && tx.value !== "0" ? `0x${BigInt(tx.value).toString(16)}` : "0x0",
        // Passing these explicitly stops the wallet from making slow
        // estimate-gas / fee RPC calls before showing its confirmation.
        ...(tx.gas ? { gas: tx.gas } : {}),
        ...(tx.gasPrice ? { gasPrice: tx.gasPrice } : {}),
      },
    ],
  })) as Hex;
}

export async function sendGrantBySig(
  account: Address,
  input: {
    fund: Address;
    nonprofit: Address;
    amountRaw: bigint;
    grantId: Hex;
    memoHash: Hex;
    deadline: bigint;
    signature: Hex;
  }
): Promise<Hex> {
  const { v, r, s } = parseSignature(input.signature);
  const data = encodeFunctionData({
    abi: fundAbi,
    functionName: "grantBySig",
    args: [
      input.nonprofit,
      input.amountRaw,
      input.grantId,
      input.memoHash,
      input.deadline,
      Number(v),
      r,
      s,
    ],
  });
  return sendTransaction(account, {
    to: input.fund,
    data,
    value: "0",
    gas: "0x7a120", // 500k ceiling; avoids a slow estimate before the popup
  });
}

export async function waitForTx(hash: Hex) {
  return readClient.waitForTransactionReceipt({ hash, timeout: 90_000 });
}

export async function readTusd8Balance(owner: Address): Promise<bigint> {
  return readClient.readContract({
    address: TUSD8_ADDRESS,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: [owner],
  });
}

export async function readAllowance(owner: Address, spender: Address): Promise<bigint> {
  return readClient.readContract({
    address: TUSD8_ADDRESS,
    abi: erc20Abi,
    functionName: "allowance",
    args: [owner, spender],
  });
}

export async function readFundBalance(fund: Address): Promise<bigint> {
  return readClient.readContract({
    address: fund,
    abi: fundAbi,
    functionName: "balance",
  });
}

export function txUrl(hash: string | null | undefined): string | null {
  if (!hash) return null;
  return `${EXPLORER_URL}/tx/${hash}`;
}

export function addressUrl(address: string | null | undefined): string | null {
  if (!address) return null;
  return `${EXPLORER_URL}/address/${address}`;
}

export function formatRawAmount(value: bigint, decimals = TUSD8_DECIMALS): string {
  const divisor = 10n ** BigInt(decimals);
  const whole = value / divisor;
  const fraction = (value % divisor).toString().padStart(decimals, "0").replace(/0+$/, "");
  const wholeFormatted = whole.toLocaleString("en-US");
  return fraction ? `${wholeFormatted}.${fraction}` : wholeFormatted;
}

export function parseAmountInput(value: string, decimals = TUSD8_DECIMALS): bigint {
  const cleaned = value.trim();
  if (!/^\d+(\.\d{0,6})?$/.test(cleaned)) {
    throw new Error("Enter a positive amount with at most 6 decimals.");
  }
  const [whole, fraction = ""] = cleaned.split(".");
  const padded = fraction.padEnd(decimals, "0").slice(0, decimals);
  const amount = BigInt(whole || "0") * 10n ** BigInt(decimals) + BigInt(padded || "0");
  if (amount <= 0n) throw new Error("Amount must be greater than zero.");
  return amount;
}
