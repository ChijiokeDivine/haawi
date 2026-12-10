import { GrantStatus } from "@/generated/prisma/client";
import { fundAbi } from "@/lib/abis";
import { getRelayer, pendingNonce, publicClient, withRelayLock } from "@/lib/chain";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import {
  splitSignature,
  verifyGrantSignature,
  type GrantIntentMessage,
} from "@/lib/grants";
import { handleError, json, readJson } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { relaySchema } from "@/lib/schemas";
import { grantDto } from "@/lib/serialize";

export const maxDuration = 60;

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await readJson(request, relaySchema);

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

    if (grant.status === GrantStatus.SUBMITTED && grant.txHash) {
      return json(grantDto(grant));
    }

    if (grant.status === GrantStatus.EXPIRED) {
      throw new AppError(410, "Grant intent has expired", "expired");
    }

    if (grant.expiresAt && grant.expiresAt.getTime() < Date.now()) {
      await prisma.grant.update({
        where: { id: grant.id },
        data: { status: GrantStatus.EXPIRED, error: "Intent expired before relay" },
      });
      throw new AppError(410, "Grant intent has expired", "expired");
    }

    if (!grant.signer || !grant.nonce || !grant.expiresAt) {
      throw new AppError(409, "Grant intent is missing signature data", "invalid_intent");
    }

    const relayer = getRelayer();
    if (!relayer) {
      throw new AppError(
        503,
        "No relayer configured. Set RELAYER_PRIVATE_KEY or submit the transaction from the frontend.",
        "relayer_unavailable"
      );
    }

    const message: GrantIntentMessage = {
      fund: grant.fundAddress as `0x${string}`,
      nonprofit: grant.nonprofitAddress as `0x${string}`,
      amount: BigInt(grant.amount),
      grantId: grant.grantId as `0x${string}`,
      memoHash: grant.memoHash as `0x${string}`,
      nonce: BigInt(grant.nonce),
      deadline: BigInt(Math.floor(grant.expiresAt.getTime() / 1000)),
    };

    const valid = await verifyGrantSignature({
      signer: grant.signer as `0x${string}`,
      message,
      signature: body.signature as `0x${string}`,
    });

    if (!valid) {
      throw new AppError(
        400,
        "Signature does not match the fund advisor",
        "invalid_signature"
      );
    }

    const { v, r, s } = splitSignature(body.signature as `0x${string}`);

    let hash: `0x${string}`;
    try {
      hash = await withRelayLock(async () => {
        // Fetch the nonce from the fast index instead of the stalled node
        // endpoint, and reuse it only for this one submission.
        const nonce = await pendingNonce(relayer.account.address);
        return relayer.wallet.writeContract({
          address: message.fund,
          abi: fundAbi,
          functionName: "grantBySig",
          args: [
            message.nonprofit,
            message.amount,
            message.grantId,
            message.memoHash,
            message.deadline,
            v,
            r,
            s,
          ],
          ...(nonce !== null ? { nonce } : {}),
          type: "legacy",
          gasPrice: BigInt(env.QDAY_GAS_PRICE_WEI),
          // Skip the relayer's estimate-gas round trip to the testnet RPC.
          gas: 500_000n,
        });
      });
    } catch (error) {
      const messageText = error instanceof Error ? error.message : String(error);
      await prisma.grant.update({
        where: { id: grant.id },
        data: { status: GrantStatus.FAILED, error: messageText },
      });
      throw new AppError(502, "Relay transaction failed", "relay_failed", messageText);
    }

    await prisma.grant.update({
      where: { id: grant.id },
      data: { status: GrantStatus.SUBMITTED, txHash: hash, error: null },
    });

    try {
      const receipt = await publicClient.waitForTransactionReceipt({
        hash,
        timeout: 45_000,
      });

      if (receipt.status === "success") {
        await prisma.grant.update({
          where: { id: grant.id },
          data: {
            status: GrantStatus.CONFIRMED,
            blockNumber: receipt.blockNumber,
            confirmedAt: new Date(),
            error: null,
          },
        });
      } else {
        await prisma.grant.update({
          where: { id: grant.id },
          data: { status: GrantStatus.FAILED, error: "Transaction reverted" },
        });
      }
    } catch {
      // The indexer will confirm the grant once the receipt is available.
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
