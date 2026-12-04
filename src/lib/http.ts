import { NextResponse } from "next/server";
import type { ZodType } from "zod";
import { env } from "./env";
import { AppError } from "./errors";

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

export function handleError(error: unknown) {
  if (error instanceof AppError) {
    return json(
      { error: error.message, code: error.code, details: error.details },
      error.status
    );
  }

  console.error(error);
  return json({ error: "Internal server error", code: "internal_error" }, 500);
}

export async function readJson<T>(request: Request, schema: ZodType<T>): Promise<T> {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    throw new AppError(400, "Invalid JSON body", "invalid_json");
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new AppError(400, "Invalid request body", "validation_error", parsed.error.issues);
  }

  return parsed.data;
}

export function requireCron(request: Request) {
  if (!env.CRON_SECRET) {
    if (process.env.NODE_ENV === "production") {
      throw new AppError(503, "CRON_SECRET is not configured", "not_configured");
    }
    return;
  }

  const header = request.headers.get("authorization");
  if (header !== `Bearer ${env.CRON_SECRET}`) {
    throw new AppError(401, "Unauthorized", "unauthorized");
  }
}
