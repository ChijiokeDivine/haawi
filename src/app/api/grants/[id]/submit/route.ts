import { parseEventLogs } from "viem";
import { GrantStatus } from "@/generated/prisma/client";
import { fundAbi } from "@/lib/abis";
import { publicClient } from "@/lib/chain";
import { AppError } from "@/lib/errors";
import { handleError, json, readJson } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { submitSchema } from "@/lib/schemas";
import { grantDto } from "@/lib/serialize";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await readJson(request, submitSchema);

    const grant = await prisma.grant.findFirst({
      where: { OR: [{ id }, { grantId: id }] },
      include: { fund: true, nonprofit: true },
    });

    if (!grant) {
      throw new AppError(404, "Grant not found", "not_found");
    }

    if (grant.status === GrantStatus.CONFIRMED) {
      return json(grantDto(grant));
    }

    await prisma.grant.update({
      where: { id: grant.id },
      data: {
        status: GrantStatus.SUBMITTED,
        txHash: body.txHash,
        error: null,
      },
    });

    try {
      const receipt = await publicClient.getTransactionReceipt({
        hash: body.txHash as `0x${string}`,
      });

      if (receipt.status !== "success") {
        await prisma.grant.update({
          where: { id: grant.id },
          data: { status: GrantStatus.FAILED, error: "Transaction reverted" },
        });
      } else {
        const match = parseEventLogs({
          abi: fundAbi,
          logs: receipt.logs,
          eventName: "GrantPaid",
          strict: false,
        }).find(
          (event) =>
            event.address.toLowerCase() === grant.fundAddress.toLowerCase() &&
            event.args.grantId === grant.grantId &&
            event.args.nonprofit?.toLowerCase() === grant.nonprofitAddress.toLowerCase() &&
            event.args.amount === BigInt(grant.amount)
        );

        if (!match) {
          await prisma.grant.update({
            where: { id: grant.id },
            data: {
              status: GrantStatus.FAILED,
              error: "Transaction does not contain a matching GrantPaid event",
            },
          });
          throw new AppError(
            400,
            "Transaction does not contain a matching GrantPaid event",
            "invalid_tx"
          );
        }

        await prisma.grant.update({
          where: { id: grant.id },
          data: {
            status: GrantStatus.CONFIRMED,
            blockNumber: receipt.blockNumber,
            confirmedAt: new Date(),
          },
        });
      }
    } catch (error) {
      if (error instanceof AppError) throw error;
      // Not mined yet; the indexer will reconcile it.
    }

    const updated = await prisma.grant.findUnique({
      where: { id: grant.id },
      include: { fund: true, nonprofit: true },
    });

    return json(grantDto(updated ?? grant));
  } catch (error) {
    return handleError(error);
  }
}
