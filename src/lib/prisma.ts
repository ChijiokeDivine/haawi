import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import { env } from "./env";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

const adapter = new PrismaPg({
  connectionString: env.DATABASE_URL,
  // Serverless functions are short-lived; keep each instance to one connection.
  max: process.env.VERCEL ? 1 : 10,
  // Neon's pooler occasionally drops idle sockets; keep them alive and fail
  // fast enough that Prisma can retry on the next request instead of hanging.
  keepAlive: true,
  connectionTimeoutMillis: 15_000,
  idleTimeoutMillis: 30_000,
});

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
