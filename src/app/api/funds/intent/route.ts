import { encodeFunctionData } from "viem";
import { fundFactoryAbi } from "@/lib/abis";
import { chain } from "@/lib/chain";
import { fundFactoryAddress } from "@/lib/env";
import { handleError, json, readJson } from "@/lib/http";
import { fundIntentSchema } from "@/lib/schemas";
import { GAS_LIMITS, txOverrides } from "@/lib/tx";

export async function POST(request: Request) {
  try {
    const body = await readJson(request, fundIntentSchema);
    const factory = fundFactoryAddress();

    const data = encodeFunctionData({
      abi: fundFactoryAbi,
      functionName: "createFund",
      args: [body.name],
    });

    return json({
      chainId: chain.id,
      from: body.advisor,
      tx: { to: factory, data, value: "0", ...txOverrides(GAS_LIMITS.createFund) },
      note: "The fund address is emitted in the FundCreated event and appears in GET /api/funds after indexing.",
    });
  } catch (error) {
    return handleError(error);
  }
}
