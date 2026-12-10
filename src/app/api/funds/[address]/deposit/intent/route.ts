import { encodeFunctionData } from "viem";
import { erc20Abi, fundAbi } from "@/lib/abis";
import { parseAmount } from "@/lib/amount";
import { chain, publicClient } from "@/lib/chain";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { handleError, json, readJson } from "@/lib/http";
import { depositIntentSchema } from "@/lib/schemas";
import { GAS_LIMITS, txOverrides } from "@/lib/tx";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ address: string }> }
) {
  try {
    const { address } = await params;
    const fund = address.toLowerCase() as `0x${string}`;
    const body = await readJson(request, depositIntentSchema);
    const amount = parseAmount(body.amount);

    const advisor = await publicClient
      .readContract({
        address: fund,
        abi: fundAbi,
        functionName: "advisor",
      })
      .catch(() => null);

    if (!advisor) {
      throw new AppError(404, "Fund not found on chain", "not_found");
    }

    const approveData = encodeFunctionData({
      abi: erc20Abi,
      functionName: "approve",
      args: [fund, amount],
    });

    const depositData = encodeFunctionData({
      abi: fundAbi,
      functionName: "deposit",
      args: [amount],
    });

    return json({
      chainId: chain.id,
      from: body.from,
      amount: body.amount,
      amountRaw: amount.toString(),
      sequential: true,
      transactions: [
        {
          label: "approve",
          to: env.QDAY_TUSD8_ADDRESS,
          data: approveData,
          value: "0",
          ...txOverrides(GAS_LIMITS.approve),
        },
        {
          label: "deposit",
          to: fund,
          data: depositData,
          value: "0",
          ...txOverrides(GAS_LIMITS.deposit),
        },
      ],
    });
  } catch (error) {
    return handleError(error);
  }
}
