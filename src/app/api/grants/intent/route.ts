import { GrantStatus } from "@/generated/prisma/client";
import { fundAbi, fundFactoryAbi, registryAbi } from "@/lib/abis";
import { parseAmount } from "@/lib/amount";
import { chain, publicClient } from "@/lib/chain";
import { fundFactoryAddress, registryAddress } from "@/lib/env";
import { AppError } from "@/lib/errors";
import {
  buildGrantTypedData,
  grantDeadline,
  hashMemo,
  newGrantId,
} from "@/lib/grants";
import { handleError, json, readJson } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { grantIntentSchema } from "@/lib/schemas";
import { grantDto } from "@/lib/serialize";

export async function POST(request: Request) {
  try {
    const body = await readJson(request, grantIntentSchema);
    const factory = fundFactoryAddress();
    const registry = registryAddress();
    const fund = body.fundAddress as `0x${string}`;
    const nonprofit = body.nonprofitAddress as `0x${string}`;

    const isFund = await publicClient.readContract({
      address: factory,
      abi: fundFactoryAbi,
      functionName: "isFund",
      args: [fund],
    });

    if (!isFund) {
      throw new AppError(404, "Fund not found", "not_found");
    }

    const advisor = await publicClient.readContract({
      address: fund,
      abi: fundAbi,
      functionName: "advisor",
    });

    const [balance, nonce, active, payout] = await Promise.all([
      publicClient.readContract({
        address: fund,
        abi: fundAbi,
        functionName: "balance",
      }),
      publicClient.readContract({
        address: fund,
        abi: fundAbi,
        functionName: "nonces",
        args: [advisor],
      }),
      publicClient.readContract({
        address: registry,
        abi: registryAbi,
        functionName: "isActive",
        args: [nonprofit],
      }),
      publicClient.readContract({
        address: registry,
        abi: registryAbi,
        functionName: "payoutOf",
        args: [nonprofit],
      }),
    ]);

    if (!active) {
      throw new AppError(400, "Nonprofit is not active", "nonprofit_inactive");
    }

    const amount = parseAmount(body.amount);
    if (amount > balance) {
      throw new AppError(400, "Grant exceeds the fund balance", "insufficient_balance");
    }

    const grantId = newGrantId();
    const memoHash = hashMemo(body.memo ?? "");
    const deadline = grantDeadline(900);
    const signer = advisor.toLowerCase();

    await prisma.fund.upsert({
      where: { address: fund.toLowerCase() },
      update: {},
      create: {
        address: fund.toLowerCase(),
        advisor: signer,
        name: `Fund ${fund.slice(0, 6)}`,
      },
    });

    await prisma.nonprofit.upsert({
      where: { address: nonprofit.toLowerCase() },
      update: { payout: payout.toLowerCase() },
      create: {
        address: nonprofit.toLowerCase(),
        payout: payout.toLowerCase(),
        name: `Nonprofit ${nonprofit.slice(0, 6)}`,
        slug: `nonprofit-${nonprofit.slice(2, 8).toLowerCase()}`,
        metadataHash: "0x0",
        active: true,
      },
    });

    const grant = await prisma.grant.create({
      data: {
        grantId,
        fundAddress: fund.toLowerCase(),
        nonprofitAddress: nonprofit.toLowerCase(),
        amount: amount.toString(),
        memo: body.memo ?? null,
        memoHash,
        status: GrantStatus.INTENT,
        signer,
        nonce: nonce.toString(),
        expiresAt: new Date(Number(deadline) * 1000),
      },
      include: { fund: true, nonprofit: true },
    });

    const typedData = buildGrantTypedData({
      fund,
      nonprofit,
      amount,
      grantId,
      memoHash,
      nonce,
      deadline,
    });

    return json(
      {
        grant: grantDto(grant),
        typedData: {
          domain: typedData.domain,
          types: typedData.types,
          primaryType: typedData.primaryType,
          message: {
            ...typedData.message,
            amount: amount.toString(),
            nonce: nonce.toString(),
            deadline: deadline.toString(),
          },
        },
        next: {
          relay: `/api/grants/${grant.id}/relay`,
          submit: `/api/grants/${grant.id}/submit`,
        },
        note: "Sign typedData with the fund advisor wallet. POST the signature to next.relay, or submit grantBySig yourself and report the hash to next.submit.",
        chainId: chain.id,
      },
      201
    );
  } catch (error) {
    return handleError(error);
  }
}
