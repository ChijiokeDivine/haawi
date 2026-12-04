import { connection, NextResponse } from "next/server";
import { GrantStatus } from "@/generated/prisma/client";
import { formatAmount } from "@/lib/amount";
import { explorerTx } from "@/lib/chain";
import { AppError } from "@/lib/errors";
import { handleError } from "@/lib/http";
import { prisma } from "@/lib/prisma";

function cell(value: unknown): string {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

export async function GET(request: Request) {
  await connection();
  try {
    const url = new URL(request.url);
    const nonprofit = url.searchParams.get("nonprofit");

    if (!nonprofit || !/^0x[a-fA-F0-9]{40}$/.test(nonprofit)) {
      throw new AppError(400, "A valid nonprofit address is required", "invalid_address");
    }

    const grants = await prisma.grant.findMany({
      where: {
        nonprofitAddress: nonprofit.toLowerCase(),
        status: GrantStatus.CONFIRMED,
      },
      orderBy: { confirmedAt: "asc" },
    });

    const header = [
      "grant_id",
      "tx_hash",
      "fund",
      "nonprofit",
      "amount",
      "amount_raw",
      "memo",
      "memo_hash",
      "confirmed_at",
      "explorer_url",
    ];

    const rows = grants.map((grant) => [
      grant.grantId,
      grant.txHash ?? "",
      grant.fundAddress,
      grant.nonprofitAddress,
      formatAmount(grant.amount),
      grant.amount,
      grant.memo ?? "",
      grant.memoHash,
      grant.confirmedAt?.toISOString() ?? "",
      grant.txHash ? explorerTx(grant.txHash) ?? "" : "",
    ]);

    const csv = [header, ...rows].map((row) => row.map(cell).join(",")).join("\n");

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="haawi-grants-${nonprofit.toLowerCase()}.csv"`,
      },
    });
  } catch (error) {
    return handleError(error);
  }
}
