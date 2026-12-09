import type { Prisma } from "@/generated/prisma/client";
import { connection } from "next/server";
import { handleError, json } from "@/lib/http";
import { syncIndex } from "@/lib/indexer";
import { prisma } from "@/lib/prisma";
import { limitParam } from "@/lib/schemas";
import { nonprofitDto } from "@/lib/serialize";

export const maxDuration = 60;

export async function GET(request: Request) {
  await connection();
  try {
    await syncIndex().catch(() => undefined);

    const url = new URL(request.url);
    const q = url.searchParams.get("q")?.trim();
    const active = url.searchParams.get("active");

    const where: Prisma.NonprofitWhereInput = {};
    if (active === "true") where.active = true;
    if (active === "false") where.active = false;
    if (q) {
      where.OR = [
        { name: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
        { category: { contains: q, mode: "insensitive" } },
      ];
    }

    const [items, count] = await Promise.all([
      prisma.nonprofit.findMany({
        where,
        include: { _count: { select: { grants: true } } },
        orderBy: { createdAt: "desc" },
        take: limitParam(url),
      }),
      prisma.nonprofit.count({ where }),
    ]);

    return json({ data: items.map(nonprofitDto), count });
  } catch (error) {
    return handleError(error);
  }
}
