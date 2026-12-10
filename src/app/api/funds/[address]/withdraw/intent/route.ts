import { encodeFunctionData } from "viem";
import { fundAbi } from "@/lib/abis";
import { parseAmount } from "@/lib/amount";
import { chain, publicClient } from "@/lib/chain";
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

    if (advisor.toLowerCase() !== body.from) {
      throw new AppError(403, "Only the fund advisor can withdraw", "not_advisor");
    }

    const balance = await publicClient.readContract({
      address: fund,
      abi: fundAbi,
      functionName: "balance",
    });

    if (amount > balance) {
      throw new AppError(400, "Withdrawal exceeds the fund balance", "insufficient_balance");
    }

    const data = encodeFunctionData({
      abi: fundAbi,
      functionName: "withdraw",
      args: [amount],
    });

    return json({
      chainId: chain.id,
      from: body.from,
      amount: body.amount,
      amountRaw: amount.toString(),
      tx: { to: fund, data, value: "0", ...txOverrides(GAS_LIMITS.withdraw) },
    });
  } catch (error) {
    return handleError(error);
  }
}
