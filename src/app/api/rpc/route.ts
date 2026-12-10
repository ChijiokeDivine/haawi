import {
  parseTransaction,
  recoverTransactionAddress,
  type TransactionSerialized,
} from "viem";

/**
 * Wallet-facing JSON-RPC proxy.
 *
 * The public QDay Aevum RPC is normally ~1s per call, but
 * `eth_getTransactionCount` intermittently stalls for 40-120s on the node.
 * Every wallet calls it right before rendering a transaction confirmation, so
 * that stall is what makes signing appear frozen.
 *
 * This proxy answers the chain id locally and serves the nonce from the
 * explorer's JSON-RPC bridge (fast, ~1s, cached) instead of the stalled node
 * endpoint. Pre-sign reads are cached briefly, and anything else (including
 * `eth_sendRawTransaction`) is forwarded upstream unchanged.
 */

const RPC_URL = process.env.QDAY_RPC_URL ?? "https://rpc-test.qday.info";
const EXPLORER_URL =
  process.env.QDAY_EXPLORER_URL ?? "https://explorer-test.qday.info";
const INDEXED_RPC_URL = `${EXPLORER_URL}/api/eth-rpc`;
const CHAIN_ID = Number(process.env.QDAY_CHAIN_ID ?? 44005);
const CHAIN_ID_HEX = `0x${CHAIN_ID.toString(16)}`;

type JsonRpcId = string | number | null;

interface JsonRpcRequest {
  jsonrpc?: string;
  id?: JsonRpcId;
  method?: string;
  params?: unknown[];
}

interface JsonRpcResponse {
  jsonrpc: "2.0";
  id: JsonRpcId;
  result?: unknown;
  error?: { code: number; message: string; data?: unknown };
}

interface CacheEntry {
  value: unknown;
  expires: number;
}

// Kept on globalThis so a dev-server recompile never loses the nonce floor
// (which would otherwise hand the wallet a stale nonce).
const store = ((globalThis as Record<string, unknown>).__haawiRpcStore ??= {
  cache: new Map<string, CacheEntry>(),
  nonceCache: new Map<string, CacheEntry & { value: number }>(),
  nonceFloor: new Map<string, number>(),
}) as {
  cache: Map<string, CacheEntry>;
  nonceCache: Map<string, CacheEntry & { value: number }>;
  nonceFloor: Map<string, number>;
};

const cache = store.cache;
const nonceCache = store.nonceCache;
const nonceFloor = store.nonceFloor;

// The chain runs a fixed legacy gas price; the node's `eth_gasPrice` stalls,
// so answer it locally.
const GAS_PRICE_HEX = `0x${BigInt(
  process.env.QDAY_GAS_PRICE_WEI ?? "1000000000"
).toString(16)}`;

// Methods wallets hit before showing a confirmation. Short TTLs keep them fresh
// while making repeat calls effectively instant.
const CACHE_TTL_MS: Record<string, number> = {
  eth_blockNumber: 1_500,
  eth_feeHistory: 10_000,
  eth_getBalance: 3_000,
  eth_getCode: 30_000,
  eth_getStorageAt: 5_000,
};

const NONCE_TTL_MS = 15_000;
const INDEXED_TIMEOUT_MS = 3_000;
const READ_TIMEOUT_MS = 2_500;

// Read methods MetaMask hits before a confirmation. If the node is stalling,
// answer them from the explorer's bridge instead of freezing the popup.
const FALLBACK_METHODS = new Set([
  "eth_blockNumber",
  "eth_feeHistory",
  "eth_getBalance",
  "eth_getCode",
  "eth_getBlockByNumber",
]);

function getCached(key: string): unknown | undefined {
  const entry = cache.get(key);
  if (!entry) return undefined;
  if (entry.expires < Date.now()) {
    cache.delete(key);
    return undefined;
  }
  return entry.value;
}

function setCached(key: string, value: unknown, ttl: number) {
  cache.set(key, { value, expires: Date.now() + ttl });
}

function hexNonce(value: number): string {
  return `0x${value.toString(16)}`;
}

async function rpcNonce(address: string, tag: string): Promise<number | null> {
  try {
    const response = await fetch(INDEXED_RPC_URL, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "eth_getTransactionCount",
        params: [address, tag],
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(INDEXED_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    const data = (await response.json()) as { result?: unknown };
    const parsed =
      typeof data.result === "string" ? Number.parseInt(data.result, 16) : Number.NaN;
    return Number.isInteger(parsed) && parsed >= 0 ? parsed : null;
  } catch {
    return null;
  }
}

/** Second, independent fast source: the explorer's transaction index. */
async function listNonce(address: string): Promise<number | null> {
  try {
    const response = await fetch(
      `${EXPLORER_URL}/api/v2/addresses/${address}/transactions?filter=from`,
      {
        headers: { accept: "application/json" },
        cache: "no-store",
        signal: AbortSignal.timeout(INDEXED_TIMEOUT_MS),
      }
    );
    if (!response.ok) return null;
    const data = (await response.json()) as {
      items?: Array<{ nonce?: unknown }>;
    };
    const items = Array.isArray(data.items) ? data.items : [];
    if (items.length === 0) return 0;
    const nonces = items
      .map((item) => Number(item.nonce))
      .filter((value) => Number.isInteger(value) && value >= 0);
    if (nonces.length === 0) return null;
    return Math.max(...nonces) + 1;
  } catch {
    return null;
  }
}

async function indexedNonce(address: string, tag: string): Promise<number | null> {
  const key = `${address.toLowerCase()}:${tag}`;
  const cached = nonceCache.get(key);
  if (cached && cached.expires > Date.now()) return cached.value;

  // The node (and the explorer's JSON-RPC bridge, which forwards to it) stalls
  // on this method, so the explorer's own index is the primary source. The
  // index only sees mined transactions; `nonceFloor` covers anything we sent.
  const listed = await listNonce(address);
  const value = listed ?? (await rpcNonce(address, tag));
  if (value === null) return null;

  nonceCache.set(key, { value, expires: Date.now() + NONCE_TTL_MS });
  return value;
}

/**
 * Returns the nonce, or null to fall through to the upstream node.
 * Never waits on the stalled node endpoint when we already know the answer.
 */
async function nonceResult(address: string, tag: string): Promise<string | null> {
  const key = address.toLowerCase();
  const indexed = await indexedNonce(address, tag);
  const floor = nonceFloor.get(key) ?? 0;

  // Wallets usually ask for both "latest" and "pending"; warm the other tag so
  // the second call is served from cache immediately.
  const other = tag === "pending" ? "latest" : "pending";
  if (!nonceCache.has(`${key}:${other}`)) void indexedNonce(address, other);

  if (indexed === null) {
    // Upstream is the only remaining source; a known floor beats a stall.
    return floor > 0 ? hexNonce(floor) : null;
  }
  return hexNonce(Math.max(indexed, floor));
}

function rememberSentNonce(address: string, nonce: number) {
  const key = address.toLowerCase();
  const next = nonce + 1;
  if (next > (nonceFloor.get(key) ?? 0)) nonceFloor.set(key, next);
  nonceCache.delete(`${key}:latest`);
  nonceCache.delete(`${key}:pending`);
}

async function forwardTo(
  url: string,
  request: JsonRpcRequest,
  timeoutMs = 30_000
): Promise<{ status: number; body: unknown }> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify(request),
    cache: "no-store",
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await response.text();
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    body = {
      jsonrpc: "2.0",
      id: request.id ?? null,
      error: { code: -32603, message: text.slice(0, 200) },
    };
  }
  return { status: response.status, body };
}

function forward(request: JsonRpcRequest, timeoutMs = 30_000) {
  return forwardTo(RPC_URL, request, timeoutMs);
}

/**
 * Tries the node first, then the explorer bridge. Both are bounded, so a
 * stalled node can never hold a wallet confirmation hostage.
 */
async function forwardRead(
  request: JsonRpcRequest
): Promise<{ status: number; body: unknown }> {
  const direct = await forward(request, READ_TIMEOUT_MS).catch(() => null);
  if (direct && usable(direct.body)) return direct;

  if (FALLBACK_METHODS.has(request.method ?? "")) {
    const viaExplorer = await forwardTo(
      INDEXED_RPC_URL,
      request,
      READ_TIMEOUT_MS
    ).catch(() => null);
    if (viaExplorer && usable(viaExplorer.body)) return viaExplorer;
  }

  if (direct) return direct;
  return {
    status: 504,
    body: {
      jsonrpc: "2.0",
      id: request.id ?? null,
      error: { code: -32603, message: "RPC unavailable" },
    },
  };
}

function usable(body: unknown): boolean {
  if (!body || typeof body !== "object") return false;
  const record = body as Record<string, unknown>;
  if ("error" in record) return false;
  return record.result !== null && record.result !== undefined;
}

function unwrap(
  id: JsonRpcId,
  forwarded: { status: number; body: unknown }
): JsonRpcResponse {
  const body = forwarded.body as JsonRpcResponse | undefined;
  if (body && typeof body === "object" && ("result" in body || "error" in body)) {
    return {
      jsonrpc: "2.0",
      id,
      result: body.result,
      ...(body.error ? { error: body.error } : {}),
    } as JsonRpcResponse;
  }
  return {
    jsonrpc: "2.0",
    id,
    error: { code: -32603, message: `Upstream RPC error (${forwarded.status})` },
  };
}

async function handleOne(request: JsonRpcRequest): Promise<JsonRpcResponse> {
  const id = request.id ?? null;
  const method = request.method ?? "";
  const params = Array.isArray(request.params) ? request.params : [];

  if (method === "eth_chainId") {
    return { jsonrpc: "2.0", id, result: CHAIN_ID_HEX };
  }

  if (method === "net_version") {
    return { jsonrpc: "2.0", id, result: String(CHAIN_ID) };
  }

  // The node stalls on these; the values are fixed by chain config.
  if (method === "eth_gasPrice") {
    return { jsonrpc: "2.0", id, result: GAS_PRICE_HEX };
  }

  if (method === "eth_maxPriorityFeePerGas") {
    return { jsonrpc: "2.0", id, result: "0x0" };
  }

  if (method === "eth_getTransactionCount") {
    const address = typeof params[0] === "string" ? params[0] : "";
    const tag = typeof params[1] === "string" ? params[1] : "latest";
    if (/^0x[0-9a-fA-F]{40}$/.test(address)) {
      const result = await nonceResult(address, tag);
      if (result !== null) return { jsonrpc: "2.0", id, result };
    }
    // Both fast sources failed; cap the node call so the wallet errors quickly
    // instead of appearing frozen.
    return unwrap(id, await forward(request, 8_000));
  }

  if (method === "eth_sendRawTransaction") {
    const raw = typeof params[0] === "string" ? params[0] : null;
    const response = unwrap(id, await forward(request));
    if (raw && !response.error) void rememberRawTransaction(raw);
    return response;
  }

  const ttl = CACHE_TTL_MS[method];
  const isLatestBlock =
    method === "eth_getBlockByNumber" && params[0] === "latest";
  if (ttl || isLatestBlock) {
    const key = `${method}:${JSON.stringify(params)}`;
    const hit = getCached(key);
    if (hit !== undefined) return { jsonrpc: "2.0", id, result: hit };
    const response = unwrap(id, await forwardRead(request));
    if (!response.error) setCached(key, response.result, ttl ?? 1_500);
    return response;
  }

  return unwrap(id, await forward(request));
}

async function rememberRawTransaction(raw: string) {
  try {
    const serialized = raw as TransactionSerialized;
    const from = await recoverTransactionAddress({
      serializedTransaction: serialized,
    });
    const parsed = parseTransaction(serialized);
    if (typeof parsed.nonce === "number") {
      rememberSentNonce(from, parsed.nonce);
    }
  } catch {
    // Ignore malformed or unsupported transactions.
  }
}

const CORS_HEADERS: Record<string, string> = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST,GET,OPTIONS",
  "access-control-allow-headers": "content-type,authorization",
  "access-control-max-age": "86400",
  "cache-control": "no-store",
};

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(request: Request) {
  let payload: JsonRpcRequest | JsonRpcRequest[];
  try {
    payload = (await request.json()) as JsonRpcRequest | JsonRpcRequest[];
  } catch {
    return Response.json(
      { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  try {
    if (Array.isArray(payload)) {
      const responses = await Promise.all(payload.map((item) => handleOne(item)));
      return Response.json(responses, { headers: CORS_HEADERS });
    }
    const response = await handleOne(payload);
    return Response.json(response, { headers: CORS_HEADERS });
  } catch (error) {
    const message = error instanceof Error ? error.message : "RPC proxy failed";
    return Response.json(
      {
        jsonrpc: "2.0",
        id: (payload as JsonRpcRequest).id ?? null,
        error: { code: -32603, message },
      },
      { status: 200, headers: CORS_HEADERS }
    );
  }
}

export async function GET() {
  return Response.json(
    {
      ok: true,
      chainId: CHAIN_ID,
      note: "Wallet JSON-RPC proxy. POST JSON-RPC requests here.",
    },
    { headers: CORS_HEADERS }
  );
}
