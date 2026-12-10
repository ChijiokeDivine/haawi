import { env } from "./env";

/**
 * Generous per-operation gas ceilings.
 *
 * Wallets normally call `eth_estimateGas` (and fee endpoints) over the network
 * before showing their confirmation window. On a public testnet RPC that can
 * take many seconds, which makes signing feel broken. Supplying `gas` and
 * `gasPrice` up front lets the wallet open immediately. Limits are ceilings:
 * unused gas is refunded, so a generous value costs nothing extra.
 */
export const GAS_LIMITS = {
  approve: 100_000n,
  deposit: 180_000n,
  withdraw: 130_000n,
  createFund: 900_000n,
  grantBySig: 320_000n,
  registerNonprofit: 600_000n,
} as const;

export interface TxOverrides {
  gas?: `0x${string}`;
  gasPrice?: `0x${string}`;
}

export function txOverrides(gasLimit: bigint): TxOverrides {
  const gasPrice = BigInt(env.QDAY_GAS_PRICE_WEI);
  return {
    gas: `0x${gasLimit.toString(16)}`,
    ...(gasPrice > 0n
      ? { gasPrice: `0x${gasPrice.toString(16)}` as `0x${string}` }
      : {}),
  };
}
