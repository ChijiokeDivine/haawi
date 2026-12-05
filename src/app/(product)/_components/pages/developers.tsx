"use client";

import { useState } from "react";
import {
  Activity,
  ArrowUpRight,
  BookOpen,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Database,
  Globe,
  RefreshCw,
  Server,
  ShieldCheck,
  Terminal,
  TriangleAlert,
  Wallet,
} from "lucide-react";
import { cn } from "../../_lib/format";
import { useApp } from "../app-provider";
import { useToast } from "../toast-provider";
import { PageHeader } from "../shared";
import {
  AddressChip,
  Badge,
  Button,
  Card,
  CardHeader,
  CopyButton,
  Skeleton,
  Tabs,
} from "../ui";

interface Endpoint {
  method: "GET" | "POST";
  path: string;
  summary: string;
  group: "Funds" | "Grants" | "Nonprofits" | "System";
  sample: string;
}

const ENDPOINTS: Endpoint[] = [
  {
    method: "GET",
    path: "/api/config",
    summary: "Chain, token, and contract addresses for this deployment.",
    group: "System",
    sample: `curl https://haawi.xyz/api/config`,
  },
  {
    method: "GET",
    path: "/api/health",
    summary: "Database, chain, and RPC liveness.",
    group: "System",
    sample: `curl https://haawi.xyz/api/health`,
  },
  {
    method: "GET",
    path: "/api/funds?advisor=0x…",
    summary: "List giving funds, optionally filtered by advisor.",
    group: "Funds",
    sample: `curl "https://haawi.xyz/api/funds?advisor=0xabc…&limit=20"`,
  },
  {
    method: "POST",
    path: "/api/funds/intent",
    summary: "Encode a createFund transaction for the factory.",
    group: "Funds",
    sample: `curl -X POST https://haawi.xyz/api/funds/intent \\
  -H "content-type: application/json" \\
  -d '{"advisor":"0x…","name":"Ada\\'s Giving Fund"}'`,
  },
  {
    method: "POST",
    path: "/api/funds/:address/deposit/intent",
    summary: "Return the approve + deposit transactions in order.",
    group: "Funds",
    sample: `curl -X POST https://haawi.xyz/api/funds/0x…/deposit/intent \\
  -H "content-type: application/json" \\
  -d '{"from":"0x…","amount":"500"}'`,
  },
  {
    method: "POST",
    path: "/api/funds/:address/withdraw/intent",
    summary: "Encode an advisor-only withdraw transaction.",
    group: "Funds",
    sample: `curl -X POST https://haawi.xyz/api/funds/0x…/withdraw/intent \\
  -H "content-type: application/json" \\
  -d '{"from":"0x…","amount":"250"}'`,
  },
  {
    method: "POST",
    path: "/api/grants/intent",
    summary: "Validate a grant and return EIP-712 typed data plus relay/submit URLs.",
    group: "Grants",
    sample: `curl -X POST https://haawi.xyz/api/grants/intent \\
  -H "content-type: application/json" \\
  -d '{"fundAddress":"0x…","nonprofitAddress":"0x…","amount":"100","memo":"Winter meals"}'`,
  },
  {
    method: "POST",
    path: "/api/grants/:id/relay",
    summary: "Relay a signed grant. Returns 503 if the relayer is unavailable.",
    group: "Grants",
    sample: `curl -X POST https://haawi.xyz/api/grants/0x…/relay \\
  -H "content-type: application/json" \\
  -d '{"signature":"0x…"}'`,
  },
  {
    method: "POST",
    path: "/api/grants/:id/submit",
    summary: "Attach a transaction hash after a direct wallet submission.",
    group: "Grants",
    sample: `curl -X POST https://haawi.xyz/api/grants/0x…/submit \\
  -H "content-type: application/json" \\
  -d '{"txHash":"0x…"}'`,
  },
  {
    method: "GET",
    path: "/api/grants?fund=0x…",
    summary: "List grants with nonprofit, fund, status, and tx metadata.",
    group: "Grants",
    sample: `curl "https://haawi.xyz/api/grants?fund=0x…&status=CONFIRMED&limit=50"`,
  },
  {
    method: "GET",
    path: "/api/nonprofits?q=clinic&active=true",
    summary: "Search the permissionless nonprofit registry.",
    group: "Nonprofits",
    sample: `curl "https://haawi.xyz/api/nonprofits?q=clinic&active=true&limit=50"`,
  },
  {
    method: "POST",
    path: "/api/nonprofits/intent",
    summary: "Encode a registry registration with metadata.",
    group: "Nonprofits",
    sample: `curl -X POST https://haawi.xyz/api/nonprofits/intent \\
  -H "content-type: application/json" \\
  -d '{"admin":"0x…","payout":"0x…","name":"River Clinic Trust"}'`,
  },
];

const GROUPS = ["System", "Funds", "Grants", "Nonprofits"] as const;
const DOCS_BASE_URL = process.env.NEXT_PUBLIC_APP_URL ?? "https://haawi.xyz";

const TYPED_DATA_SNIPPET = `const domain = {
  name: "Haawi Giving Fund",
  version: "1",
  chainId: 44005,
  verifyingContract: fundAddress,
};

const types = {
  Grant: [
    { name: "fund", type: "address" },
    { name: "nonprofit", type: "address" },
    { name: "amount", type: "uint256" },
    { name: "grantId", type: "bytes32" },
    { name: "memoHash", type: "bytes32" },
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint256" },
  ],
};

const signature = await wallet.signTypedData({
  domain,
  types,
  primaryType: "Grant",
  message,
});`;

const TS_SNIPPET = `import { createPublicClient, http } from "viem";

const client = createPublicClient({
  transport: http("https://rpc-test.qday.info"),
});

const [fund, registry] = await Promise.all([
  client.readContract({ address, abi: fundAbi, functionName: "balance" }),
  client.readContract({ address: registry, abi: registryAbi, functionName: "isActive", args: [nonprofit] }),
]);`;

export function DevelopersPage() {
  const { config, configLoading, configError, health, healthLoading, refreshHealth } =
    useApp();
  const { toast } = useToast();
  const [group, setGroup] = useState<(typeof GROUPS)[number]>("System");
  const [snippet, setSnippet] = useState<"curl" | "typed" | "viem">("curl");
  const [copied, setCopied] = useState<string | null>(null);

  const chainUp = health?.chain.status === "up";
  const dbUp = health?.database === "up";
  const healthy = Boolean(health?.ok);

  const baseUrl = DOCS_BASE_URL;

  const endpoints = ENDPOINTS.filter((endpoint) => endpoint.group === group);

  const copy = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      setTimeout(() => setCopied(null), 1600);
      toast({ title: "Copied to clipboard", tone: "success", duration: 1800 });
    } catch {
      toast({ title: "Could not copy", tone: "error" });
    }
  };

  const snippetText =
    snippet === "typed"
      ? TYPED_DATA_SNIPPET
      : snippet === "viem"
        ? TS_SNIPPET
        : `# Health check\ncurl ${baseUrl}/api/health\n\n# Create a grant intent\ncurl -X POST ${baseUrl}/api/grants/intent \\\n  -H "content-type: application/json" \\\n  -d '{\n    "fundAddress": "0xYourFund",\n    "nonprofitAddress": "0xNonprofit",\n    "amount": "100",\n    "memo": "Winter meals"\n  }'`;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Developers"
        actions={
          <>
            <Button
              variant="secondary"
              size="md"
              onClick={() => {
                refreshHealth();
                toast({ title: "Refreshing health", tone: "info", duration: 1600 });
              }}
              loading={healthLoading}
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              Refresh
            </Button>
            <a
              href="/api/openapi"
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-[9px] bg-[#2a5ce6] px-3.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#1f4bcc]"
            >
              <BookOpen className="size-3.5" aria-hidden="true" />
              OpenAPI
            </a>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "HTTP API",
            value: configError ? "Unreachable" : config ? "Online" : "Checking",
            hint: "/api/config and /api/health",
            icon: Server,
            up: !configError && Boolean(config),
          },
          {
            label: "Database",
            value: dbUp ? "Connected" : health ? "Down" : "Checking",
            hint: "Index and cache only",
            icon: Database,
            up: dbUp,
          },
          {
            label: "Chain RPC",
            value: chainUp ? "Synced" : health ? "Degraded" : "Checking",
            hint: health?.chain.blockNumber
              ? `Block #${Number(health.chain.blockNumber).toLocaleString()}`
              : "Aevum",
            icon: Globe,
            up: chainUp,
          },
          {
            label: "Contracts",
            value:
              config?.contracts.registry && config?.contracts.fundFactory
                ? "Configured"
                : "Not deployed",
            hint: "Registry + fund factory",
            icon: ShieldCheck,
            up: Boolean(
              config?.contracts.registry && config?.contracts.fundFactory
            ),
          },
        ].map((stat) => (
          <Card key={stat.label} className="p-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] font-medium text-muted">{stat.label}</p>
                <p
                  className={cn(
                    "mt-1 text-[15px] font-semibold tracking-[-0.01em]",
                    stat.up ? "text-ink" : "text-amber-700"
                  )}
                >
                  {stat.value}
                </p>
              </div>
              <span
                className={cn(
                  "flex size-8 items-center justify-center rounded-lg",
                  stat.up
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-amber-50 text-amber-700"
                )}
              >
                <stat.icon className="size-4" aria-hidden="true" />
              </span>
            </div>
          </Card>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <Card>
          <CardHeader title="Configuration" />
          {configLoading && !config ? (
            <div className="space-y-3 p-4">
              {Array.from({ length: 6 }).map((_, index) => (
                <Skeleton key={index} className="h-8 w-full" />
              ))}
            </div>
          ) : configError ? (
            <div className="p-4">
              <p className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-[11.5px] leading-5 text-rose-700">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {configError}
              </p>
            </div>
          ) : config ? (
            <div className="divide-y divide-line px-4">
              {[
                { label: "Chain", value: config.chain.name, mono: false },
                { label: "Chain ID", value: String(config.chain.id), mono: true },
                { label: "Native token", value: config.chain.nativeSymbol, mono: true },
                { label: "RPC", value: config.chain.rpcUrl, mono: true, href: config.chain.rpcUrl },
                {
                  label: "Explorer",
                  value: config.chain.explorerUrl ?? "—",
                  mono: true,
                  href: config.chain.explorerUrl ?? undefined,
                },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="shrink-0 text-[11.5px] text-muted">{row.label}</span>
                  {row.href ? (
                    <a
                      href={row.href}
                      target="_blank"
                      rel="noreferrer"
                      className={cn(
                        "truncate text-right text-[11px] font-medium text-[#2a5ce6] hover:underline",
                        row.mono && "font-mono text-[10.5px]"
                      )}
                    >
                      {row.value.replace(/^https?:\/\//, "")}
                    </a>
                  ) : (
                    <span
                      className={cn(
                        "truncate text-right text-[11.5px] font-medium text-ink",
                        row.mono && "font-mono text-[10.5px]"
                      )}
                    >
                      {row.value}
                    </span>
                  )}
                </div>
              ))}
              <div className="flex items-center justify-between gap-3 py-3">
                <span className="shrink-0 text-[11.5px] text-muted">tUSD8</span>
                <AddressChip
                  address={config.contracts.tusd8}
                  explorerUrl={
                    config.chain.explorerUrl
                      ? `${config.chain.explorerUrl}/address/${config.contracts.tusd8}`
                      : null
                  }
                />
              </div>
              <div className="flex items-center justify-between gap-3 py-3">
                <span className="shrink-0 text-[11.5px] text-muted">Registry</span>
                {config.contracts.registry ? (
                  <AddressChip
                    address={config.contracts.registry}
                    explorerUrl={
                      config.chain.explorerUrl
                        ? `${config.chain.explorerUrl}/address/${config.contracts.registry}`
                        : null
                    }
                  />
                ) : (
                  <Badge tone="amber">Not configured</Badge>
                )}
              </div>
              <div className="flex items-center justify-between gap-3 py-3">
                <span className="shrink-0 text-[11.5px] text-muted">Fund factory</span>
                {config.contracts.fundFactory ? (
                  <AddressChip
                    address={config.contracts.fundFactory}
                    explorerUrl={
                      config.chain.explorerUrl
                        ? `${config.chain.explorerUrl}/address/${config.contracts.fundFactory}`
                        : null
                    }
                  />
                ) : (
                  <Badge tone="amber">Not configured</Badge>
                )}
              </div>
            </div>
          ) : null}
          <div className="border-t border-line p-3">
            <p className="flex items-start gap-2 px-1 text-[10.5px] leading-4 text-muted">
              <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
              Addresses are public. The app never needs a private key or a server-side signer.
            </p>
          </div>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader
              title="Quick start"
              description="Copy a request and run it"
              action={
                <Tabs
                  value={snippet}
                  onChange={setSnippet}
                  items={[
                    { value: "curl", label: "curl" },
                    { value: "typed", label: "EIP-712" },
                    { value: "viem", label: "viem" },
                  ]}
                />
              }
            />
            <div className="relative">
              <pre className="scrollbar-slim max-h-[320px] overflow-auto bg-[#0b1e3f] p-4 font-mono text-[10.5px] leading-[1.7] text-[#c9d6f5]">
                <code>{snippetText}</code>
              </pre>
              <button
                type="button"
                onClick={() => void copy(snippetText, "snippet")}
                className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/10 px-2 py-1 text-[10px] font-semibold text-white/80 backdrop-blur transition-colors hover:bg-white/20"
              >
                {copied === "snippet" ? (
                  <Check className="size-3" aria-hidden="true" />
                ) : (
                  <Copy className="size-3" aria-hidden="true" />
                )}
                {copied === "snippet" ? "Copied" : "Copy"}
              </button>
            </div>
          </Card>

          <Card>
            <CardHeader title="EIP-712 domain" />
            <div className="space-y-2 p-4 text-[11px]">
              {[
                ["name", "Haawi Giving Fund"],
                ["version", "1"],
                ["chainId", String(config?.chain.id ?? 44005)],
                ["verifyingContract", "the giving fund"],
              ].map(([key, value]) => (
                <div key={key} className="flex items-center justify-between gap-3">
                  <span className="font-mono text-[10px] text-muted">{key}</span>
                  <span className="truncate text-right font-medium text-ink">{value}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-[13px] font-semibold text-ink">HTTP endpoints</h2>
            <p className="mt-0.5 text-[11px] text-muted">
              {ENDPOINTS.length} routes · JSON in, JSON out · no API key
            </p>
          </div>
          <Tabs
            value={group}
            onChange={setGroup}
            items={GROUPS.map((item) => ({
              value: item,
              label: item,
              count: ENDPOINTS.filter((endpoint) => endpoint.group === item).length,
            }))}
          />
        </div>
        <div className="divide-y divide-line">
          {endpoints.map((endpoint) => (
            <div key={`${endpoint.method}-${endpoint.path}`} className="p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    "rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.06em]",
                    endpoint.method === "GET"
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-[#eef2ff] text-[#2a5ce6]"
                  )}
                >
                  {endpoint.method}
                </span>
                <code className="font-mono text-[11.5px] font-semibold text-ink">
                  {endpoint.path}
                </code>
                <span className="ml-auto">
                  <CopyButton value={endpoint.path} label="Copy endpoint path" />
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-4 text-muted">{endpoint.summary}</p>
              <div className="relative mt-2">
                <pre className="scrollbar-slim overflow-x-auto rounded-lg border border-line bg-surface-3/70 px-3 py-2 font-mono text-[10px] leading-[1.6] text-[#46566f]">
                  <code>{endpoint.sample}</code>
                </pre>
              </div>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-surface-3/50 px-4 py-2.5 text-[10.5px] text-muted">
          <span className="flex items-center gap-1.5">
            <Terminal className="size-3.5" aria-hidden="true" />
            Base URL: <code className="font-mono">{baseUrl}</code>
          </span>
          <a
            href="/api/openapi"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-[#2a5ce6] hover:underline"
          >
            Full schema
            <ArrowUpRight className="size-3" aria-hidden="true" />
          </a>
        </div>
      </Card>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          {
            icon: Code2,
            title: "OpenAPI document",
            body: "Machine-readable schema for every route.",
            href: "/api/openapi",
            external: false,
          },
          {
            icon: Activity,
            title: "Live health",
            body: "DB, chain, and RPC status in JSON.",
            href: "/api/health",
            external: false,
          },
          {
            icon: Wallet,
            title: "Aevum faucet",
            body: "Claim tQDAY for gas and tUSD8 to test.",
            href: "https://faucet.qday.info",
            external: true,
          },
        ].map((link) => (
          <a
            key={link.title}
            href={link.href}
            target={link.external ? "_blank" : undefined}
            rel={link.external ? "noreferrer" : undefined}
            className="group flex items-start gap-3 rounded-xl border border-line bg-white p-4 transition-colors hover:border-[#cfd8ea] hover:bg-surface-3"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#eef2ff] text-[#2a5ce6]">
              <link.icon className="size-4" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="flex items-center gap-1 text-[12px] font-semibold text-ink">
                {link.title}
                <ArrowUpRight
                  className="size-3 text-muted opacity-0 transition-opacity group-hover:opacity-100"
                  aria-hidden="true"
                />
              </span>
              <span className="mt-0.5 block text-[10.5px] leading-4 text-muted">
                {link.body}
              </span>
            </span>
          </a>
        ))}
      </div>

    </div>
  );
}
