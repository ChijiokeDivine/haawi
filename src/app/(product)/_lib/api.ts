import type {
  AppConfigDto,
  DepositIntentResponse,
  FundDto,
  FundIntentResponse,
  GrantDto,
  GrantIntentResponse,
  HealthDto,
  ListResponse,
  NonprofitDto,
  NonprofitIntentResponse,
  WithdrawIntentResponse,
} from "./types";

export class ApiError extends Error {
  status: number;
  code?: string;
  details?: unknown;

  constructor(message: string, status: number, code?: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function apiFetch<T>(
  path: string,
  init?: RequestInit & { timeoutMs?: number }
): Promise<T> {
  const { timeoutMs = 20_000, ...rest } = init ?? {};
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  if (rest.signal) {
    if (rest.signal.aborted) controller.abort();
    else rest.signal.addEventListener("abort", () => controller.abort(), { once: true });
  }

  try {
    const response = await fetch(path, {
      ...rest,
      cache: "no-store",
      signal: controller.signal,
      headers: {
        ...(rest.body ? { "content-type": "application/json" } : {}),
        ...(rest.headers ?? {}),
      },
    });

    const text = await response.text();
    let body: unknown = null;
    if (text) {
      try {
        body = JSON.parse(text);
      } catch {
        body = text;
      }
    }

    if (!response.ok) {
      const record =
        body && typeof body === "object" ? (body as Record<string, unknown>) : {};
      throw new ApiError(
        typeof record.error === "string"
          ? record.error
          : `Request failed with status ${response.status}`,
        response.status,
        typeof record.code === "string" ? record.code : undefined,
        record.details
      );
    }

    return body as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new ApiError("The request timed out. Try again.", 408, "timeout");
    }
    throw new ApiError(
      error instanceof Error ? error.message : "Network request failed",
      0,
      "network_error"
    );
  } finally {
    clearTimeout(timer);
  }
}

export function query(params: Record<string, string | number | boolean | null | undefined>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === null || value === undefined || value === "") continue;
    search.set(key, String(value));
  }
  const serialized = search.toString();
  return serialized ? `?${serialized}` : "";
}

export const api = {
  config: () => apiFetch<AppConfigDto>("/api/config"),
  health: () => apiFetch<HealthDto>("/api/health", { timeoutMs: 12_000 }),

  funds: (advisor?: string | null, limit = 50) =>
    apiFetch<ListResponse<FundDto>>(`/api/funds${query({ advisor, limit })}`),
  fund: (address: string) => apiFetch<FundDto>(`/api/funds/${address}`),
  fundIntent: (advisor: string, name: string) =>
    apiFetch<FundIntentResponse>("/api/funds/intent", {
      method: "POST",
      body: JSON.stringify({ advisor, name }),
    }),

  depositIntent: (address: string, from: string, amount: string) =>
    apiFetch<DepositIntentResponse>(`/api/funds/${address}/deposit/intent`, {
      method: "POST",
      body: JSON.stringify({ from, amount }),
    }),
  withdrawIntent: (address: string, from: string, amount: string) =>
    apiFetch<WithdrawIntentResponse>(`/api/funds/${address}/withdraw/intent`, {
      method: "POST",
      body: JSON.stringify({ from, amount }),
    }),

  grants: (params: {
    fund?: string | null;
    nonprofit?: string | null;
    status?: string | null;
    limit?: number;
  } = {}) => apiFetch<ListResponse<GrantDto>>(`/api/grants${query(params)}`),
  grant: (id: string) => apiFetch<GrantDto>(`/api/grants/${id}`),
  grantIntent: (input: {
    fundAddress: string;
    nonprofitAddress: string;
    amount: string;
    memo?: string;
  }) =>
    apiFetch<GrantIntentResponse>("/api/grants/intent", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  relayGrant: (id: string, signature: string) =>
    apiFetch<GrantDto>(`/api/grants/${id}/relay`, {
      method: "POST",
      body: JSON.stringify({ signature }),
    }),
  submitGrant: (id: string, txHash: string) =>
    apiFetch<GrantDto>(`/api/grants/${id}/submit`, {
      method: "POST",
      body: JSON.stringify({ txHash }),
    }),

  nonprofits: (params: { q?: string | null; active?: boolean | null; limit?: number } = {}) =>
    apiFetch<ListResponse<NonprofitDto>>(`/api/nonprofits${query(params)}`),
  nonprofit: (address: string) =>
    apiFetch<NonprofitDto>(`/api/nonprofits/${address}`),
  nonprofitIntent: (input: {
    admin: string;
    payout: string;
    name: string;
    slug?: string;
    description?: string;
    website?: string;
    category?: string;
    logoUrl?: string;
  }) =>
    apiFetch<NonprofitIntentResponse>("/api/nonprofits/intent", {
      method: "POST",
      body: JSON.stringify(input),
    }),
};

export function grantExportUrl(nonprofit: string): string {
  return `/api/grants/export${query({ nonprofit })}`;
}
