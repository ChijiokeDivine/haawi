import { formatAmount } from "@/lib/amount";
import { fundAbi } from "@/lib/abis";
import { publicClient } from "@/lib/chain";
import { AppError } from "@/lib/errors";
import { handleError, json } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { fundDto } from "@/lib/serialize";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ address: string }> }
) {
  try {
    const { address } = await params;
    const normalized = address.toLowerCase();

    const fund = await prisma.fund.findUnique({
      where: { address: normalized },
      include: { _count: { select: { grants: true } } },
    });

    if (!fund) {
      throw new AppError(404, "Fund not indexed yet", "not_found");
    }

    const reads = await Promise.allSettled([
      publicClient.readContract({
        address: normalized as `0x${string}`,
        abi: fundAbi,
        functionName: "balance",
      }),
      publicClient.readContract({
        address: normalized as `0x${string}`,
        abi: fundAbi,
        functionName: "totalDeposited",
      }),
      publicClient.readContract({
        address: normalized as `0x${string}`,
        abi: fundAbi,
        functionName: "totalGranted",
      }),
    ]);

    const value = (index: number) =>
      reads[index].status === "fulfilled"
        ? formatAmount(reads[index].value as bigint)
        : null;

    return json(
      fundDto(fund, {
        balance: value(0) ?? undefined,
        totalDeposited: value(1) ?? undefined,
        totalGranted: value(2) ?? undefined,
      })
    );
  } catch (error) {
    return handleError(error);
  }
}
