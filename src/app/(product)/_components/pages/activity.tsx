"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Download,
  FileCheck2,
  HandCoins,
  Plus,
  ReceiptText,
  Search,
  Sparkles,
  Users,
} from "lucide-react";
import type { GrantDto, ListResponse } from "../../_lib/types";
import { demoGrants } from "../../_lib/demo";
import {
  cn,
  downloadCsv,
  formatCompact,
  formatDate,
  formatDateTime,
  shortAddress,
  timeAgo,
} from "../../_lib/format";
import { useApi } from "../../_lib/hooks";
import { useApp } from "../app-provider";
import { useFund } from "../fund-provider";
import { useWallet } from "../wallet-provider";
import { GrantDrawer } from "../grant-drawer";
import { GrantWizard } from "../grant-wizard";
import { PageHeader, StatusBadge } from "../shared";
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  SearchInput,
  Select,
  Skeleton,
  Tabs,
} from "../ui";

type Filter = "ALL" | "CONFIRMED" | "PENDING" | "FAILED";
type Range = "30" | "90" | "365" | "all";

const MONTHS = 6;

export function ActivityPage() {
  const { preview } = useApp();
  const { fund, isDemo } = useFund();
  const { connected } = useWallet();

  const [filter, setFilter] = useState<Filter>("ALL");
  const [range, setRange] = useState<Range>("90");
  const [search, setSearch] = useState("");
  const [wizardOpen, setWizardOpen] = useState(false);
  const [drawerId, setDrawerId] = useState<string | null>(null);
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
  }, []);

  const grantsQuery = useApi<ListResponse<GrantDto>>(
    fund && !isDemo ? `/api/grants?fund=${fund.address}&limit=200` : null,
    { pollMs: 30_000 }
  );

  const grants = useMemo(() => {
    const data = grantsQuery.data?.data ?? [];
    if (data.length > 0) return data;
    return isDemo || preview ? demoGrants : [];
  }, [grantsQuery.data, isDemo, preview]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const grantParam = params.get("grant");
    if (grantParam) setDrawerId(grantParam);
    if (params.toString()) window.history.replaceState({}, "", "/activity");
  }, []);

  const confirmed = useMemo(
    () => grants.filter((grant) => grant.status === "CONFIRMED"),
    [grants]
  );
  const totalGiven = confirmed.reduce(
    (sum, grant) => sum + Number(grant.amountFormatted),
    0
  );
  const supported = new Set(confirmed.map((grant) => grant.nonprofitAddress)).size;
  const average = confirmed.length ? totalGiven / confirmed.length : 0;
  const pending = grants.filter(
    (grant) => grant.status === "INTENT" || grant.status === "SUBMITTED"
  ).length;

  const rangeFiltered = useMemo(() => {
    if (range === "all" || now === null) return grants;
    const cutoff = now - Number(range) * 86_400_000;
    return grants.filter((grant) => new Date(grant.createdAt).getTime() >= cutoff);
  }, [grants, range, now]);

  const filtered = useMemo(() => {
    let list = rangeFiltered;
    if (filter === "CONFIRMED") {
      list = list.filter((grant) => grant.status === "CONFIRMED");
    } else if (filter === "PENDING") {
      list = list.filter(
        (grant) => grant.status === "INTENT" || grant.status === "SUBMITTED"
      );
    } else if (filter === "FAILED") {
      list = list.filter(
        (grant) => grant.status === "FAILED" || grant.status === "EXPIRED"
      );
    }
    const needle = search.trim().toLowerCase();
    if (!needle) return list;
    return list.filter((grant) =>
      [
        grant.nonprofit?.name ?? "",
        grant.memo ?? "",
        grant.txHash ?? "",
        grant.nonprofitAddress,
      ]
        .join(" ")
        .toLowerCase()
        .includes(needle)
    );
  }, [rangeFiltered, filter, search]);

  const monthly = useMemo(() => {
    const anchor =
      now ??
      (grants[0] ? new Date(grants[0].createdAt).getTime() : null);
    if (anchor === null) return [];
    const base = new Date(anchor);
    const buckets: Array<{ key: string; label: string; value: number; count: number }> = [];
    for (let offset = MONTHS - 1; offset >= 0; offset -= 1) {
      const date = new Date(base.getFullYear(), base.getMonth() - offset, 1);
      buckets.push({
        key: `${date.getFullYear()}-${date.getMonth()}`,
        label: date.toLocaleDateString("en-US", { month: "short" }),
        value: 0,
        count: 0,
      });
    }
    const index = new Map(buckets.map((bucket) => [bucket.key, bucket]));
    for (const grant of confirmed) {
      const date = new Date(grant.confirmedAt ?? grant.createdAt);
      const bucket = index.get(`${date.getFullYear()}-${date.getMonth()}`);
      if (!bucket) continue;
      bucket.value += Number(grant.amountFormatted);
      bucket.count += 1;
    }
    return buckets;
  }, [confirmed, grants, now]);

  const peak = Math.max(...monthly.map((bucket) => bucket.value), 1);

  const exportCsv = () => {
    const rows: string[][] = [
      [
        "grant_id",
        "nonprofit",
        "nonprofit_address",
        "amount_tusd8",
        "status",
        "memo",
        "tx_hash",
        "created_at",
        "confirmed_at",
      ],
      ...filtered.map((grant) => [
        grant.grantId,
        grant.nonprofit?.name ?? "",
        grant.nonprofitAddress,
        grant.amountFormatted,
        grant.status,
        grant.memo ?? "",
        grant.txHash ?? "",
        grant.createdAt,
        grant.confirmedAt ?? "",
      ]),
    ];
    downloadCsv(`haawi-activity-${range}-days.csv`, rows);
  };

  const drawerGrant = grants.find((grant) => grant.id === drawerId) ?? null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Activity"
        actions={
          <Button
            variant="secondary"
            size="md"
            onClick={exportCsv}
            disabled={filtered.length === 0}
          >
            <Download className="size-3.5" aria-hidden="true" />
            Export CSV
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Confirmed giving",
            value: `${formatCompact(totalGiven)} tUSD8`,
            icon: HandCoins,
            tone: "bg-[#eef2ff] text-[#2a5ce6]",
          },
          {
            label: "Average grant",
            value: `${formatCompact(average)} tUSD8`,
            icon: ReceiptText,
            tone: "bg-emerald-50 text-emerald-700",
          },
          {
            label: "Causes supported",
            value: String(supported),
            icon: Users,
            tone: "bg-violet-50 text-violet-700",
          },
          {
            label: "Awaiting settlement",
            value: String(pending),
            icon: FileCheck2,
            tone: "bg-amber-50 text-amber-700",
          },
        ].map((stat) => (
          <Card key={stat.label} className="flex items-start justify-between p-4">
            <div>
              <p className="text-[11px] font-medium text-muted">{stat.label}</p>
              <p className="mt-1 tabular text-[20px] font-semibold tracking-[-0.02em] text-ink">
                {stat.value}
              </p>
            </div>
            <span className={cn("flex size-8 items-center justify-center rounded-lg", stat.tone)}>
              <stat.icon className="size-4" aria-hidden="true" />
            </span>
          </Card>
        ))}
      </div>

      <Card>
          <CardHeader
            title="Giving cadence"
            action={<Badge tone="slate">{formatCompact(monthly.reduce((sum, item) => sum + item.value, 0))} total</Badge>}
          />
          <div className="p-4 sm:p-5">
            <div className="flex h-[140px] items-end gap-2 sm:gap-3">
              {monthly.map((bucket) => {
                const height = bucket.value > 0 ? Math.max((bucket.value / peak) * 100, 6) : 2;
                return (
                  <div key={bucket.key} className="group flex flex-1 flex-col items-center gap-2">
                    <div className="relative flex h-[110px] w-full items-end justify-center">
                      <div
                        className={cn(
                          "w-full max-w-[46px] rounded-t-md transition-colors",
                          bucket.value > 0
                            ? "bg-[#2a5ce6]/85 group-hover:bg-[#2a5ce6]"
                            : "bg-surface-2"
                        )}
                        style={{ height: `${height}%` }}
                      />
                      {bucket.value > 0 && (
                        <span className="absolute -top-5 hidden rounded bg-[#0b1e3f] px-1.5 py-0.5 text-[9px] font-semibold text-white group-hover:block">
                          {formatCompact(bucket.value)}
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] font-medium text-muted">{bucket.label}</span>
                  </div>
                );
              })}
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-3 text-center">
              <div>
                <p className="text-[9.5px] uppercase tracking-[0.1em] text-[#94a1b8]">This month</p>
                <p className="mt-0.5 tabular text-[12.5px] font-semibold text-ink">
                  {formatCompact(monthly[monthly.length - 1]?.value ?? 0)} tUSD8
                </p>
              </div>
              <div>
                <p className="text-[9.5px] uppercase tracking-[0.1em] text-[#94a1b8]">Grants</p>
                <p className="mt-0.5 tabular text-[12.5px] font-semibold text-ink">
                  {monthly.reduce((sum, item) => sum + item.count, 0)}
                </p>
              </div>
              <div>
                <p className="text-[9.5px] uppercase tracking-[0.1em] text-[#94a1b8]">Peak month</p>
                <p className="mt-0.5 tabular text-[12.5px] font-semibold text-ink">
                  {formatCompact(peak)} tUSD8
                </p>
              </div>
            </div>
          </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line p-4 lg:flex-row lg:items-center lg:justify-between">
          <Tabs
            value={filter}
            onChange={setFilter}
            items={[
              { value: "ALL", label: "All", count: rangeFiltered.length },
              {
                value: "CONFIRMED",
                label: "Confirmed",
                count: rangeFiltered.filter((grant) => grant.status === "CONFIRMED").length,
              },
              {
                value: "PENDING",
                label: "Pending",
                count: rangeFiltered.filter(
                  (grant) => grant.status === "INTENT" || grant.status === "SUBMITTED"
                ).length,
              },
              {
                value: "FAILED",
                label: "Failed",
                count: rangeFiltered.filter(
                  (grant) => grant.status === "FAILED" || grant.status === "EXPIRED"
                ).length,
              },
            ]}
          />
          <div className="flex items-center gap-2">
            <div className="w-[130px]">
              <Select
                value={range}
                onChange={(event) => setRange(event.target.value as Range)}
                aria-label="Date range"
              >
                <option value="30">30 days</option>
                <option value="90">90 days</option>
                <option value="365">1 year</option>
                <option value="all">All time</option>
              </Select>
            </div>
            <div className="relative flex-1 lg:w-[230px]">
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder="Search ledger…"
              />
            </div>
          </div>
        </div>

        {grantsQuery.loading && grants.length === 0 ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="flex items-center gap-3">
                <Skeleton className="size-8 rounded-full" />
                <Skeleton className="h-3 flex-1" />
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-6 w-20" />
              </div>
            ))}
          </div>
        ) : grantsQuery.error && !isDemo && grants.length === 0 ? (
          <ErrorState message={grantsQuery.error} onRetry={grantsQuery.refresh} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<Search className="size-5" aria-hidden="true" />}
            title={grants.length === 0 ? "The ledger is empty" : "No entries in this view"}
            description={
              grants.length === 0
                ? connected
                  ? "Your first signed grant will appear here as soon as it is submitted."
                  : "Connect a wallet to load the ledger for your fund."
                : "Try a wider date range, another status, or clear the search."
            }
            action={
              grants.length === 0 ? (
                <Button size="sm" onClick={() => setWizardOpen(true)}>
                  <Plus className="size-3.5" aria-hidden="true" />
                  Make a grant
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setFilter("ALL");
                    setRange("all");
                    setSearch("");
                  }}
                >
                  Reset filters
                </Button>
              )
            }
          />
        ) : (
          <>
            <div className="hidden md:block">
              <div className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_120px_110px_130px] items-center gap-3 border-b border-line bg-surface-3/60 px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.1em] text-[#94a1b8]">
                <span>Nonprofit</span>
                <span>Memo</span>
                <span className="text-right">Amount</span>
                <span>Status</span>
                <span className="text-right">Confirmed</span>
              </div>
              <div className="divide-y divide-line">
                {filtered.map((grant) => (
                  <button
                    key={grant.id}
                    type="button"
                    onClick={() => setDrawerId(grant.id)}
                    className="grid w-full grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_120px_110px_130px] items-center gap-3 px-5 py-3 text-left transition-colors hover:bg-surface-3"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Avatar
                        name={grant.nonprofit?.name ?? "Nonprofit"}
                        seed={grant.nonprofitAddress}
                        size="sm"
                      />
                      <span className="min-w-0">
                        <span className="block truncate text-[12px] font-semibold text-ink">
                          {grant.nonprofit?.name ?? shortAddress(grant.nonprofitAddress, 5)}
                        </span>
                        <span className="block truncate font-mono text-[9.5px] text-[#94a1b8]">
                          {grant.grantId.slice(0, 12)}…
                        </span>
                      </span>
                    </span>
                    <span className="truncate text-[11px] text-muted">
                      {grant.memo || "—"}
                    </span>
                    <span className="text-right">
                      <span className="block tabular text-[12px] font-semibold text-ink">
                        {grant.amountFormatted}
                      </span>
                      <span className="block text-[9px] font-medium uppercase tracking-[0.06em] text-muted">
                        tUSD8
                      </span>
                    </span>
                    <span>
                      <StatusBadge status={grant.status} />
                    </span>
                    <span
                      className="text-right text-[10.5px] text-muted"
                      title={formatDateTime(grant.confirmedAt ?? grant.createdAt)}
                    >
                      {grant.confirmedAt
                        ? timeAgo(grant.confirmedAt)
                        : formatDate(grant.createdAt)}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="divide-y divide-line md:hidden">
              {filtered.map((grant) => (
                <button
                  key={grant.id}
                  type="button"
                  onClick={() => setDrawerId(grant.id)}
                  className="w-full px-4 py-3 text-left transition-colors active:bg-surface-3"
                >
                  <div className="flex items-start gap-2.5">
                    <Avatar
                      name={grant.nonprofit?.name ?? "Nonprofit"}
                      seed={grant.nonprofitAddress}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="truncate text-[12px] font-semibold text-ink">
                          {grant.nonprofit?.name ?? shortAddress(grant.nonprofitAddress, 5)}
                        </p>
                        <StatusBadge status={grant.status} />
                      </div>
                      <p className="mt-0.5 truncate text-[10.5px] text-muted">
                        {grant.memo || "No memo"} · {timeAgo(grant.confirmedAt ?? grant.createdAt)}
                      </p>
                      <p className="mt-1 tabular text-[12.5px] font-semibold text-ink">
                        {grant.amountFormatted}{" "}
                        <span className="text-[9.5px] font-medium text-muted">tUSD8</span>
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-surface-3/50 px-4 py-2.5 text-[10.5px] text-muted">
              <span>
                {filtered.length} entries · {formatCompact(filtered.reduce((sum, grant) => sum + Number(grant.amountFormatted), 0))} tUSD8
              </span>
              <span className="flex items-center gap-2">
                <Link
                  href="/grants"
                  className="inline-flex items-center gap-1 font-semibold text-[#2a5ce6] hover:underline"
                >
                  Grant workspace
                  <ArrowRight className="size-3" aria-hidden="true" />
                </Link>
              </span>
            </div>
          </>
        )}
      </Card>

      <GrantWizard
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        onCreated={(grant) => {
          grantsQuery.refresh();
          setDrawerId(grant.id);
        }}
      />

      <GrantDrawer
        grantId={drawerId}
        initialGrant={drawerGrant}
        onClose={() => setDrawerId(null)}
      />
    </div>
  );
}
