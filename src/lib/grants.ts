import { randomBytes } from "node:crypto";
import {
  encodeFunctionData,
  keccak256,
  toHex,
  verifyTypedData,
  type Address,
  type Hex,
} from "viem";
import { fundAbi } from "./abis";
import { chain } from "./chain";

export const GRANT_TYPES = {
  Grant: [
    { name: "fund", type: "address" },
    { name: "nonprofit", type: "address" },
    { name: "amount", type: "uint256" },
    { name: "grantId", type: "bytes32" },
    { name: "memoHash", type: "bytes32" },
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint256" },
  ],
} as const;

export type GrantIntentMessage = {
  fund: Address;
  nonprofit: Address;
  amount: bigint;
  grantId: Hex;
  memoHash: Hex;
  nonce: bigint;
  deadline: bigint;
};

export function buildGrantTypedData(message: GrantIntentMessage) {
  return {
    domain: {
      name: "Haawi Giving Fund",
      version: "1",
      chainId: chain.id,
      verifyingContract: message.fund,
    },
    types: GRANT_TYPES,
    primaryType: "Grant" as const,
    message,
  };
}

export function newGrantId(): Hex {
  return `0x${randomBytes(32).toString("hex")}`;
}

export function hashMemo(memo: string): Hex {
  return keccak256(toHex(memo));
}

export function grantDeadline(seconds = 900): bigint {
  return BigInt(Math.floor(Date.now() / 1000) + seconds);
}

export function splitSignature(signature: Hex) {
  const raw = signature.slice(2);
  if (raw.length !== 130) {
    throw new Error("Signature must be 65 bytes");
  }

  return {
    r: `0x${raw.slice(0, 64)}` as Hex,
    s: `0x${raw.slice(64, 128)}` as Hex,
    v: Number.parseInt(raw.slice(128, 130), 16),
  };
}

export async function verifyGrantSignature(args: {
  signer: Address;
  message: GrantIntentMessage;
  signature: Hex;
}): Promise<boolean> {
  const typedData = buildGrantTypedData(args.message);
  return verifyTypedData({
    address: args.signer,
    domain: typedData.domain,
    types: typedData.types,
    primaryType: typedData.primaryType,
    message: typedData.message,
    signature: args.signature,
  });
}

export function encodeGrantBySig(args: {
  nonprofit: Address;
  amount: bigint;
  grantId: Hex;
  memoHash: Hex;
  deadline: bigint;
  signature: Hex;
}): Hex {
  const { v, r, s } = splitSignature(args.signature);

  return encodeFunctionData({
    abi: fundAbi,
    functionName: "grantBySig",
    args: [args.nonprofit, args.amount, args.grantId, args.memoHash, args.deadline, v, r, s],
  });
}
