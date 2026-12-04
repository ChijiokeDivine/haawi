import { z } from "zod";
import { AppError } from "./errors";

const address = z.string().regex(/^0x[a-fA-F0-9]{40}$/, "Expected a 0x-prefixed address");
const optionalAddress = z.union([address, z.literal("")]).optional();

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  QDAY_RPC_URL: z.string().url().default("https://rpc-test.qday.info"),
  QDAY_CHAIN_ID: z.coerce.number().int().positive().default(44005),
  QDAY_NETWORK_NAME: z.string().default("QDay Aevum Testnet"),
  QDAY_EXPLORER_URL: z.string().default("https://explorer-test.qday.info"),
  QDAY_NATIVE_SYMBOL: z.string().default("tQDAY"),
  QDAY_TUSD8_ADDRESS: address.default("0x456569838f1d43009A91ebA4263147Afd7233483"),
  QDAY_REGISTRY_ADDRESS: optionalAddress,
  QDAY_FUND_FACTORY_ADDRESS: optionalAddress,
  QDAY_INDEXER_START_BLOCK: z.string().optional(),
  QDAY_GAS_PRICE_WEI: z.string().default("1000000000"),
  INDEXER_POLL_MS: z.coerce.number().int().positive().default(5000),
  CRON_SECRET: z.string().optional(),
  RELAYER_PRIVATE_KEY: z.string().optional(),
});

// Vercel Postgres exposes POSTGRES_URL / POSTGRES_PRISMA_URL. Accept those so a
// connected store works without manually copying the URL into DATABASE_URL.
const databaseUrl =
  process.env.DATABASE_URL ||
  process.env.POSTGRES_URL ||
  process.env.POSTGRES_PRISMA_URL;

const parsed = schema.safeParse({ ...process.env, DATABASE_URL: databaseUrl });

if (!parsed.success) {
  throw new Error(`Invalid environment: ${parsed.error.message}`);
}

export const env = parsed.data;

export function requireAddress(value: string | undefined, name: string): `0x${string}` {
  if (!value) {
    throw new AppError(503, `${name} is not configured`, "not_configured");
  }
  return value as `0x${string}`;
}

export const registryAddress = () =>
  requireAddress(env.QDAY_REGISTRY_ADDRESS, "QDAY_REGISTRY_ADDRESS");

export const fundFactoryAddress = () =>
  requireAddress(env.QDAY_FUND_FACTORY_ADDRESS, "QDAY_FUND_FACTORY_ADDRESS");
