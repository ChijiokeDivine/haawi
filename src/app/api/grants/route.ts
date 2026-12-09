import type { Prisma } from "@/generated/prisma/client";
import { connection } from "next/server";
import { AppError } from "@/lib/errors";
import { handleError, json } from "@/lib/http";
import { syncIndex } from "@/lib/indexer";
import { prisma } from "@/lib/prisma";
import { limitParam, statusSchema } from "@/lib/schemas";
import { grantDto } from "@/lib/serialize";

export const maxDuration = 60;

export async function GET(request: Request) {
  await connection();
  try {
    await syncIndex().catch(() => undefined);

    const url = new URL(request.url);
    const fund = url.searchParams.get("fund");
    const nonprofit = url.searchParams.get("nonprofit");
    const status = url.searchParams.get("status");

    const where: Prisma.GrantWhereInput = {};

    if (fund) {
      if (!/^0x[a-fA-F0-9]{40}$/.test(fund)) {
        throw new AppError(400, "Invalid fund address", "invalid_address");
      }
      where.fundAddress = fund.toLowerCase();
    }

    if (nonprofit) {
      if (!/^0x[a-fA-F0-9]{40}$/.test(nonprofit)) {
        throw new AppError(400, "Invalid nonprofit address", "invalid_address");
      }
      where.nonprofitAddress = nonprofit.toLowerCase();
    }

    if (status) {
      const parsed = statusSchema.safeParse(status.toUpperCase());
      if (!parsed.success) {
        throw new AppError(400, "Invalid status", "invalid_status");
      }
      where.status = parsed.data;
    }

    const [items, count] = await Promise.all([
      prisma.grant.findMany({
        where,
        include: { fund: true, nonprofit: true },
        orderBy: { createdAt: "desc" },
        take: limitParam(url),
      }),
      prisma.grant.count({ where }),
    ]);

    return json({ data: items.map(grantDto), count });
  } catch (error) {
    return handleError(error);
  }
}
