import type { Fund, Grant, Nonprofit } from "../generated/prisma/client";
import { formatAmount } from "./amount";
import { explorerAddress, explorerTx } from "./chain";

export function nonprofitDto(
  nonprofit: Nonprofit & { _count?: { grants: number } }
) {
  return {
    address: nonprofit.address,
    payout: nonprofit.payout,
    name: nonprofit.name,
    slug: nonprofit.slug,
    description: nonprofit.description,
    website: nonprofit.website,
    category: nonprofit.category,
    logoUrl: nonprofit.logoUrl,
    metadataHash: nonprofit.metadataHash,
    metadataUri: nonprofit.metadataUri,
    active: nonprofit.active,
    registeredTx: nonprofit.registeredTx,
    registeredAt: nonprofit.registeredAt,
    grantCount: nonprofit._count?.grants,
    explorerUrl: explorerAddress(nonprofit.address as `0x${string}`),
    createdAt: nonprofit.createdAt,
    updatedAt: nonprofit.updatedAt,
  };
}

export function fundDto(
  fund: Fund & { _count?: { grants: number } },
  onchain?: {
    balance?: string;
    totalDeposited?: string;
    totalGranted?: string;
  }
) {
  return {
    address: fund.address,
    advisor: fund.advisor,
    name: fund.name,
    grantCount: fund._count?.grants,
    balance: onchain?.balance ?? null,
    totalDeposited: onchain?.totalDeposited ?? null,
    totalGranted: onchain?.totalGranted ?? null,
    explorerUrl: explorerAddress(fund.address as `0x${string}`),
    createdAt: fund.createdAt,
    updatedAt: fund.updatedAt,
  };
}

export function grantDto(
  grant: Grant & { fund?: Fund | null; nonprofit?: Nonprofit | null }
) {
  return {
    id: grant.id,
    grantId: grant.grantId,
    fundAddress: grant.fundAddress,
    nonprofitAddress: grant.nonprofitAddress,
    amount: grant.amount,
    amountFormatted: formatAmount(grant.amount),
    memo: grant.memo,
    memoHash: grant.memoHash,
    status: grant.status,
    txHash: grant.txHash,
    txUrl: grant.txHash ? explorerTx(grant.txHash) : null,
    blockNumber: grant.blockNumber?.toString() ?? null,
    signer: grant.signer,
    error: grant.error,
    expiresAt: grant.expiresAt,
    confirmedAt: grant.confirmedAt,
    createdAt: grant.createdAt,
    updatedAt: grant.updatedAt,
    fund: grant.fund
      ? {
          address: grant.fund.address,
          advisor: grant.fund.advisor,
          name: grant.fund.name,
        }
      : null,
    nonprofit: grant.nonprofit
      ? {
          address: grant.nonprofit.address,
          payout: grant.nonprofit.payout,
          name: grant.nonprofit.name,
          slug: grant.nonprofit.slug,
        }
      : null,
  };
}
