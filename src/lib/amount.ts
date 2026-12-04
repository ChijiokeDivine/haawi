import { formatUnits, parseUnits } from "viem";
import { AppError } from "./errors";

export const TUSD8_DECIMALS = 6;

export function parseAmount(value: string): bigint {
  if (!/^\d+(\.\d{1,6})?$/.test(value)) {
    throw new AppError(
      400,
      "Amount must be a positive decimal with at most 6 places",
      "invalid_amount"
    );
  }

  const amount = parseUnits(value, TUSD8_DECIMALS);
  if (amount <= 0n) {
    throw new AppError(400, "Amount must be greater than zero", "invalid_amount");
  }

  return amount;
}

export function formatAmount(value: bigint | string): string {
  return formatUnits(BigInt(value), TUSD8_DECIMALS);
}
