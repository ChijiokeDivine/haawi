"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  ArrowUpFromLine,
  Check,
  CircleDollarSign,
  Clock3,
  HandCoins,
  Landmark,
  Plus,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";
import { useApi } from "../../_lib/hooks";
import type {
  GrantDto,
  ListResponse,
  NonprofitDto,
} from "../../_lib/types";
import { demoGrants, demoNonprofits } from "../../_lib/demo";
import {
  cn,
  formatCompact,
  formatToken,
  percentage,
  shortAddress,
  timeAgo,
} from "../../_lib/format";
import { useApp } from "../app-provider";
import { useFund } from "../fund-provider";
import { useWallet } from "../wallet-provider";
import { useToast } from "../toast-provider";
import {
  Money,
  PageHeader,
  StatusBadge,
} from "../shared";
import {
  Avatar,
  Badge,
  Button,
  ButtonLink,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  Progress,
  Skeleton,
} from "../ui";

const CATEGORY_COLORS = ["#2a5ce6", "#12a37a", "#e08a2e", "#7a44d1", "#c02d63"];

function AllocationRing({
  granted,
  deposited,
}: {
  granted: number;
  deposited: number;
}) {
  const ratio = percentage(granted, deposited);
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (ratio / 100) * circumference;

  return (
    <div className="flex items-center gap-3">
      <div className="relative size-[86px]">
        <svg viewBox="0 0 86 86" className="size-full -rotate-90">
          <circle
            cx="43"
            cy="43"
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.12)"
            strokeWidth="7"
          />
          <circle
            cx="43"
            cy="43"
            r={radius}
            fill="none"
            stroke="#7ea1ff"
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="transition-[stroke-dashoffset] duration-700"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="tabular text-[15px] font-bold text-white">
            {ratio < 1 && ratio > 0 ? "<1" : Math.round(ratio)}%
          </span>
          <span className="text-[8.5px] font-medium uppercase tracking-[0.08em] text-white/45">
            granted
          </span>
        </div>
      </div>
    </div>
  );
}

export function OverviewPage() {
  const { connected, connect, connecting } = useWallet();
  const { preview, health, config, contractsReady } = useApp();
  const { fund, isDemo, loading: fundLoading, error: fundError, refresh } = useFund();
  const { toast } = useToast();

  const grantsQuery = useApi<ListResponse<GrantDto>>(
    fund && !isDemo ? `/api/grants?fund=${fund.address}&limit=100` : null,
    { pollMs: 30_000 }
  );
  const nonprofitsQuery = useApi<ListResponse<NonprofitDto>>(
    "/api/nonprofits?active=true&limit=100"
  );

  const grants = isDemo ? demoGrants : grantsQuery.data?.data ?? [];
  const nonprofits = useMemo(() => {
    const data = nonprofitsQuery.data?.data ?? [];
    if (preview && isDemo) return demoNonprofits;
    if (data.length > 0) return data;
    return preview ? demoNonprofits : [];
  }, [nonprofitsQuery.data, isDemo, preview]);

  const confirmed = grants.filter((grant) => grant.status === "CONFIRMED");
  const pending = grants.filter(
    (grant) => grant.status === "INTENT" || grant.status === "SUBMITTED"
  );
  const totalGranted = confirmed.reduce(
    (sum, grant) => sum + Number(grant.amountFormatted),
    0
  );
  const supported = new Set(confirmed.map((grant) => grant.nonprofitAddress)).size;
  const deposited = Number(fund?.totalDeposited ?? 0);
  const available = fund?.balance ? Number(fund.balance) : 0;

  const byCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const grant of confirmed) {
      const nonprofit = nonprofits.find(
        (item) => item.address.toLowerCase() === grant.nonprofitAddress.toLowerCase()
      );
      const category = nonprofit?.category ?? "Other";
      map.set(category, (map.get(category) ?? 0) + Number(grant.amountFormatted));
    }
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  }, [confirmed, nonprofits]);

  const categoryTotal = byCategory.reduce((sum, [, value]) => sum + value, 0);
  const recent = grants.slice(0, 5);
  const hasFund = Boolean(fund);

  const handleConnect = async () => {
    const ok = await connect();
    if (!ok) {
      toast({
        title: "Wallet not connected",
        description: "Approve the connection request in your wallet to continue.",
        tone: "error",
      });
    }
  };

  const greeting = connected ? "Welcome back" : "Your giving fund";

  return (
    <div className="space-y-6">
      <PageHeader
        title={greeting}
        actions={
          connected ? (
            <>
              <ButtonLink
                href={fund ? "/fund?deposit=1" : "/fund?create=1"}
                variant="secondary"
                size="md"
              >
                <ArrowDownToLine className="size-3.5" aria-hidden="true" />
                {fund ? "Deposit" : "Open a fund"}
              </ButtonLink>
              <ButtonLink href="/grants?new=1" size="md">
                <Plus className="size-3.5" aria-hidden="true" />
                New grant
              </ButtonLink>
            </>
          ) : (
            <Button variant="secondary" size="md" onClick={() => void handleConnect()} loading={connecting}>
              <Wallet className="size-3.5" aria-hidden="true" />
              Connect wallet
            </Button>
          )
        }
      />

      {fundError && !isDemo && (
        <Card className="border-rose-200 bg-rose-50/40">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <p className="text-[12px] text-rose-700">
              The fund API could not be reached: {fundError}
            </p>
            <Button variant="secondary" size="sm" onClick={refresh}>
              Retry
            </Button>
          </div>
        </Card>
      )}

      <div className="rounded-2xl bg-[#0b1e3f] p-5 text-white sm:p-7">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-white/45">
              Available to give
            </p>

            <div className="mt-2 flex flex-wrap items-end gap-x-3 gap-y-1">
              {fundLoading && !fund ? (
                <Skeleton className="h-12 w-52 bg-white/10" />
              ) : (
                <>
                  <span className="tabular text-[38px] font-semibold leading-none tracking-[-0.03em] sm:text-[46px]">
                    <Money value={fund?.balance ?? "0"} symbol="" />
                  </span>
                  <span className="pb-1 text-[14px] font-semibold text-white/55">tUSD8</span>
                </>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-[11.5px] text-white/55">
              <span>
                <span className="text-white/40">Deposited</span>{" "}
                <span className="tabular font-semibold text-white/85">
                  {formatToken(fund?.totalDeposited ?? "0")} tUSD8
                </span>
              </span>
              <span>
                <span className="text-white/40">Granted</span>{" "}
                <span className="tabular font-semibold text-white/85">
                  {formatToken(
                    fund?.totalGranted ?? (totalGranted ? String(totalGranted) : "0")
                  )}{" "}
                  tUSD8
                </span>
              </span>
              {fund && (
                <button
                  type="button"
                  onClick={() => void navigator.clipboard.writeText(fund.address)}
                  className="inline-flex items-center gap-1.5 px-1 py-0.5 font-mono text-[10.5px] text-white/45 transition-colors hover:text-white/80"
                  title="Copy fund address"
                >
                  {shortAddress(fund.address, 5)}
                  <ArrowUpRight className="size-3" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-6 rounded-xl border border-white/10 px-4 py-3 lg:w-[300px]">
            <AllocationRing granted={Number(fund?.totalGranted ?? totalGranted)} deposited={deposited} />
            <div className="flex flex-1 items-center justify-around gap-4">
              <div>
                <p className="text-[9.5px] font-semibold uppercase tracking-[0.1em] text-white/35">
                  Grants
                </p>
                <p className="mt-1 tabular text-[17px] font-semibold text-white">
                  {grants.length}
                </p>
              </div>
              <div>
                <p className="text-[9.5px] font-semibold uppercase tracking-[0.1em] text-white/35">
                  Causes
                </p>
                <p className="mt-1 tabular text-[17px] font-semibold text-white">
                  {supported}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Total granted",
            value: `${formatToken(fund?.totalGranted ?? totalGranted)} tUSD8`,
            icon: HandCoins,
            tone: "bg-[#eef2ff] text-[#2a5ce6]",
          },
          {
            label: "Available balance",
            value: `${formatToken(fund?.balance ?? available)} tUSD8`,
            icon: CircleDollarSign,
            tone: "bg-emerald-50 text-emerald-700",
          },
          {
            label: "Grants made",
            value: String(grants.filter((grant) => grant.status === "CONFIRMED").length),
            icon: Landmark,
            tone: "bg-violet-50 text-violet-700",
          },
          {
            label: "Pending",
            value: String(pending.length),
            icon: Clock3,
            tone: "bg-amber-50 text-amber-700",
          },
        ].map((stat) => (
          <Card key={stat.label} className="p-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] font-medium text-muted">{stat.label}</p>
                <p className="mt-1.5 tabular text-[20px] font-semibold tracking-[-0.02em] text-ink">
                  {stat.value}
                </p>
              </div>
              <span className={cn("flex size-8 items-center justify-center rounded-lg", stat.tone)}>
                <stat.icon className="size-4" aria-hidden="true" />
              </span>
            </div>
          </Card>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(320px,1fr)]">
        <div className="space-y-5">
          <Card className="overflow-hidden">
            <CardHeader
              title="Recent grants"
              action={
                <Link
                  href="/grants"
                  className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#2a5ce6] hover:underline"
                >
                  View all
                  <ArrowRight className="size-3" aria-hidden="true" />
                </Link>
              }
            />
            {grantsQuery.loading && !isDemo && !grants.length ? (
              <div className="space-y-3 p-4">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div key={index} className="flex items-center gap-3">
                    <Skeleton className="size-9 rounded-[10px]" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-3 w-1/3" />
                      <Skeleton className="h-2.5 w-1/5" />
                    </div>
                    <Skeleton className="h-6 w-20" />
                  </div>
                ))}
              </div>
            ) : grantsQuery.error && !isDemo ? (
              <ErrorState message={grantsQuery.error} onRetry={grantsQuery.refresh} compact />
            ) : recent.length === 0 ? (
              <EmptyState
                compact
                icon={<HandCoins className="size-5" aria-hidden="true" />}
                title="No grants yet"
                action={
                  <ButtonLink href="/grants?new=1" size="sm">
                    <Plus className="size-3.5" aria-hidden="true" />
                    Make a grant
                  </ButtonLink>
                }
              />
            ) : (
              <div className="divide-y divide-line">
                {recent.map((grant) => (
                  <Link
                    key={grant.id}
                    href={`/grants?grant=${grant.id}`}
                    className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-3 sm:px-5"
                  >
                    <Avatar
                      name={grant.nonprofit?.name ?? "Nonprofit"}
                      seed={grant.nonprofitAddress}
                      size="md"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12.5px] font-semibold text-ink">
                        {grant.nonprofit?.name ?? shortAddress(grant.nonprofitAddress, 5)}
                      </p>
                      <p className="mt-0.5 truncate text-[10.5px] text-muted">
                        {grant.memo || "No memo"} · {timeAgo(grant.createdAt)}
                      </p>
                    </div>
                    <div className="hidden text-right sm:block">
                      <p className="tabular text-[12.5px] font-semibold text-ink">
                        {grant.amountFormatted} <span className="text-[10px] font-medium text-muted">tUSD8</span>
                      </p>
                      <div className="mt-0.5 flex justify-end">
                        <StatusBadge status={grant.status} />
                      </div>
                    </div>
                    <div className="text-right sm:hidden">
                      <p className="tabular text-[12px] font-semibold text-ink">
                        {grant.amountFormatted}
                      </p>
                      <div className="mt-0.5 flex justify-end">
                        <StatusBadge status={grant.status} />
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </Card>

        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Giving by cause" />
            <div className="p-4">
              {byCategory.length === 0 ? (
                <div className="py-4 text-center">
                  <p className="text-[12px] font-medium text-ink">No confirmed grants yet</p>
                  <ButtonLink href="/nonprofits" variant="soft" size="sm" className="mt-3">
                    Browse causes
                    <ArrowRight className="size-3" aria-hidden="true" />
                  </ButtonLink>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {byCategory.map(([category, value], index) => (
                    <div key={category}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-[11.5px] font-medium text-ink-soft">
                          {category}
                        </span>
                        <span className="tabular text-[11px] font-semibold text-ink">
                          {formatCompact(value)}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-2">
                        <div
                          className="h-full rounded-full transition-[width] duration-700"
                          style={{
                            width: `${percentage(value, categoryTotal)}%`,
                            backgroundColor: CATEGORY_COLORS[index % CATEGORY_COLORS.length],
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>

        </div>
      </div>
    </div>
  );
}
