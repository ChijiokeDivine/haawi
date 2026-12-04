import { connection } from "next/server";
import { publicClient } from "@/lib/chain";
import { json } from "@/lib/http";
import { prisma } from "@/lib/prisma";

export async function GET() {
  await connection();
  const [database, chain] = await Promise.allSettled([
    prisma.$queryRaw`SELECT 1`,
    publicClient.getBlockNumber(),
  ]);

  const ok = database.status === "fulfilled" && chain.status === "fulfilled";

  return json(
    {
      ok,
      database: database.status === "fulfilled" ? "up" : "down",
      chain: {
        status: chain.status === "fulfilled" ? "up" : "down",
        blockNumber: chain.status === "fulfilled" ? chain.value.toString() : null,
      },
    },
    ok ? 200 : 503
  );
}
