import type { Prisma } from "@/generated/prisma/client";
import { connection } from "next/server";
import { AppError } from "@/lib/errors";
import { handleError, json } from "@/lib/http";
import { syncIndex } from "@/lib/indexer";
import { prisma } from "@/lib/prisma";
import { limitParam } from "@/lib/schemas";
import { fundDto } from "@/lib/serialize";

export const maxDuration = 60;

export async function GET(request: Request) {
  await connection();
  try {
    await syncIndex().catch(() => undefined);

    const url = new URL(request.url);
    const advisor = url.searchParams.get("advisor");

    if (advisor && !/^0x[a-fA-F0-9]{40}$/.test(advisor)) {
      throw new AppError(400, "Invalid advisor address", "invalid_address");
    }

    const where: Prisma.FundWhereInput = advisor
      ? { advisor: advisor.toLowerCase() }
      : {};

    const [items, count] = await Promise.all([
      prisma.fund.findMany({
        where,
        include: { _count: { select: { grants: true } } },
        orderBy: { createdAt: "desc" },
        take: limitParam(url),
      }),
      prisma.fund.count({ where }),
    ]);

    return json({ data: items.map((fund) => fundDto(fund)), count });
  } catch (error) {
    return handleError(error);
  }
}
