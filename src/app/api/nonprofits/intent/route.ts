import { encodeFunctionData, zeroAddress } from "viem";
import { registryAbi } from "@/lib/abis";
import { chain, publicClient } from "@/lib/chain";
import { registryAddress } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { handleError, json, readJson } from "@/lib/http";
import { encodeMetadata, normalizeMetadata } from "@/lib/metadata";
import { nonprofitIntentSchema } from "@/lib/schemas";
import { GAS_LIMITS, txOverrides } from "@/lib/tx";

export async function POST(request: Request) {
  try {
    const body = await readJson(request, nonprofitIntentSchema);
    const registry = registryAddress();

    const existingPayout = await publicClient.readContract({
      address: registry,
      abi: registryAbi,
      functionName: "payoutOf",
      args: [body.admin],
    });

    if (existingPayout.toLowerCase() !== zeroAddress) {
      throw new AppError(409, "This address is already registered", "already_registered");
    }

    const metadata = normalizeMetadata(body);
    const { metadataHash, metadataUri } = encodeMetadata(metadata);

    const data = encodeFunctionData({
      abi: registryAbi,
      functionName: "register",
      args: [body.payout, metadataHash, metadataUri],
    });

    return json({
      chainId: chain.id,
      from: body.admin,
      tx: {
        to: registry,
        data,
        value: "0",
        ...txOverrides(GAS_LIMITS.registerNonprofit),
      },
      metadata,
      metadataHash,
      metadataUri,
    });
  } catch (error) {
    return handleError(error);
  }
}
