import { z } from "zod";

export const addressSchema = z
  .string()
  .regex(/^0x[a-fA-F0-9]{40}$/, "Expected a 0x-prefixed address")
  .transform((value) => value.toLowerCase() as `0x${string}`);

export const amountSchema = z
  .string()
  .regex(/^\d+(\.\d{1,6})?$/, "Expected a decimal amount with at most 6 places");

export const statusSchema = z.enum([
  "INTENT",
  "SUBMITTED",
  "CONFIRMED",
  "FAILED",
  "EXPIRED",
]);

export const nonprofitMetadataSchema = z.object({
  name: z.string().trim().min(1).max(120),
  slug: z.string().trim().max(48).optional(),
  description: z.string().trim().max(600).optional(),
  website: z.string().trim().max(300).optional(),
  category: z.string().trim().max(60).optional(),
  logoUrl: z.string().trim().max(500).optional(),
});

export const nonprofitIntentSchema = nonprofitMetadataSchema.extend({
  admin: addressSchema,
  payout: addressSchema,
});

export const nonprofitUpdateIntentSchema = nonprofitIntentSchema;

export const nonprofitStatusIntentSchema = z.object({
  admin: addressSchema,
  active: z.boolean(),
});

export const fundIntentSchema = z.object({
  advisor: addressSchema,
  name: z.string().trim().min(1).max(80),
});

export const grantIntentSchema = z.object({
  fundAddress: addressSchema,
  nonprofitAddress: addressSchema,
  amount: amountSchema,
  memo: z.string().trim().max(280).optional(),
});

export const relaySchema = z.object({
  signature: z
    .string()
    .regex(/^0x[a-fA-F0-9]{130}$/, "Expected a 65-byte hex signature"),
});

export const submitSchema = z.object({
  txHash: z.string().regex(/^0x[a-fA-F0-9]{64}$/, "Expected a transaction hash"),
});

export const depositIntentSchema = z.object({
  from: addressSchema,
  amount: amountSchema,
});

export function limitParam(url: URL, fallback = 50, max = 100): number {
  const raw = Number(url.searchParams.get("limit") ?? fallback);
  if (!Number.isFinite(raw) || raw <= 0) return fallback;
  return Math.min(Math.floor(raw), max);
}
