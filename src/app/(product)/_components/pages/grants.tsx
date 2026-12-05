"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Download,
  ExternalLink,
  HandCoins,
  Plus,
  Search,
  SlidersHorizontal,
  Wallet,
} from "lucide-react";
import { api } from "../../_lib/api";
import type { GrantDto, ListResponse, NonprofitDto } from "../../_lib/types";
import { demoGrants } from "../../_lib/demo";
import {
  downloadCsv,
  formatCompact,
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
import {
  PageHeader,
  StatusBadge,
} from "../shared";
import {
  Avatar,
  Badge,
  Button,
  ButtonLink,
  Card,
  EmptyState,
  ErrorState,
  SearchInput,
  Skeleton,
  Tabs,
} from "../ui";

type Filter = "ALL" | "PENDING" | "CONFIRMED" | "FAILED" | "EXPIRED";

function filterGrants(grants: GrantDto[], filter: Filter): GrantDto[] {
  switch (filter) {
    case "PENDING":
      return grants.filter(
        (grant) => grant.status === "INTENT" || grant.status === "SUBMITTED"
      );
    case "CONFIRMED":
      return grants.filter((grant) => grant.status === "CONFIRMED");
    case "FAILED":
      return grants.filter((grant) => grant.status === "FAILED");
    case "EXPIRED":
      return grants.filter((grant) => grant.status === "EXPIRED");
    default:
      return grants;
  }
}

function syntheticNonprofit(address: string): NonprofitDto {
  return {
    address,
    payout: address,
    name: `Nonprofit ${shortAddress(address, 4)}`,
    slug: "",
    description: "Address entered manually.",
    website: null,
    category: null,
    logoUrl: null,
    metadataHash: "0x0",
    metadataUri: null,
    active: true,
    registeredTx: null,
    registeredAt: null,
    explorerUrl: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export function GrantsPage() {
  const { preview } = useApp();
  const { fund, isDemo, loading: fundLoading } = useFund();
  const { connected } = useWallet();

  const [filter, setFilter] = useState<Filter>("ALL");
  const [search, setSearch] = useState("");
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardSeed, setWizardSeed] = useState<{
    nonprofit: NonprofitDto | null;
    amount: string;
  }>({ nonprofit: null, amount: "" });
  const [drawerId, setDrawerId] = useState<string | null>(null);

  const grantsQuery = useApi<ListResponse<GrantDto>>(
    fund && !isDemo ? `/api/grants?fund=${fund.address}&limit=100` : null,
    { pollMs: 30_000 }
  );

  const grants = useMemo(() => {
    const data = grantsQuery.data?.data ?? [];
    if (data.length > 0) return data;
    if (isDemo || preview) return demoGrants;
    return [];
  }, [grantsQuery.data, isDemo, preview]);

  const openWizard = (seed?: { nonprofit?: NonprofitDto | null; amount?: string }) => {
    setWizardSeed({
      nonprofit: seed?.nonprofit ?? null,
      amount: seed?.amount ?? "",
    });
    setWizardOpen(true);
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const wantsNew = params.get("new") === "1";
    const grantParam = params.get("grant");
    const nonprofitParam = params.get("nonprofit");
    const amountParam = params.get("amount") ?? "";

    if (grantParam) setDrawerId(grantParam);
    if (wantsNew || nonprofitParam) {
      if (nonprofitParam && /^0x[a-fA-F0-9]{40}$/.test(nonprofitParam)) {
        void api
          .nonprofit(nonprofitParam)
          .then((item) => openWizard({ nonprofit: item, amount: amountParam }))
          .catch(() =>
            openWizard({
              nonprofit: syntheticNonprofit(nonprofitParam),
              amount: amountParam,
            })
          );
      } else {
        openWizard();
      }
    }

    if (wantsNew || grantParam || nonprofitParam) {
      window.history.replaceState({}, "", "/grants");
    }
    // Intentionally runs once on mount to consume deep links.
  }, []);

  const statusFiltered = filterGrants(grants, filter);
  const filtered = statusFiltered.filter((grant) => {
    const needle = search.trim().toLowerCase();
    if (!needle) return true;
    return [
      grant.nonprofit?.name ?? "",
      grant.memo ?? "",
      grant.fundAddress,
      grant.nonprofitAddress,
      grant.txHash ?? "",
    ]
      .join(" ")
      .toLowerCase()
      .includes(needle);
  });

  const confirmed = grants.filter((grant) => grant.status === "CONFIRMED");
  const confirmedVolume = confirmed.reduce(
    (sum, grant) => sum + Number(grant.amountFormatted),
    0
  );
  const pending = grants.filter(
    (grant) => grant.status === "INTENT" || grant.status === "SUBMITTED"
  ).length;
  const failed = grants.filter((grant) => grant.status === "FAILED").length;
  const successRate = grants.length
    ? Math.round((confirmed.length / grants.length) * 100)
    : 0;

  const exportCsv = () => {
    const rows: string[][] = [
      [
        "grant_id",
        "fund",
        "nonprofit",
        "amount",
        "status",
        "memo",
        "tx_hash",
        "created_at",
        "confirmed_at",
      ],
      ...filtered.map((grant) => [
        grant.grantId,
        grant.fundAddress,
        grant.nonprofitAddress,
        grant.amountFormatted,
        grant.status,
        grant.memo ?? "",
        grant.txHash ?? "",
        grant.createdAt,
        grant.confirmedAt ?? "",
      ]),
    ];
    downloadCsv(
      `haawi-grants-${fund?.address.slice(2, 8) ?? "all"}.csv`,
      rows
    );
  };

  const onCreated = (grant: GrantDto) => {
    grantsQuery.refresh();
    setDrawerId(grant.id);
  };

  const drawerGrant = grants.find((grant) => grant.id === drawerId) ?? null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Grants"
        actions={
          <>
            <Button
              variant="secondary"
              size="md"
              onClick={exportCsv}
              disabled={filtered.length === 0}
            >
              <Download className="size-3.5" aria-hidden="true" />
              Export
            </Button>
            <Button size="md" onClick={() => openWizard()}>
              <Plus className="size-3.5" aria-hidden="true" />
              New grant
            </Button>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Confirmed volume",
            value: `${formatCompact(confirmedVolume)} tUSD8`,
          },
          {
            label: "Success rate",
            value: `${successRate}%`,
          },
          {
            label: "Awaiting confirmation",
            value: String(pending),
          },
          {
            label: "Failed / expired",
            value: String(
              grants.filter(
                (grant) => grant.status === "FAILED" || grant.status === "EXPIRED"
              ).length
            ),
          },
        ].map((stat) => (
          <Card key={stat.label} className="p-4">
            <p className="text-[11px] font-medium text-muted">{stat.label}</p>
            <p className="mt-1 tabular text-[20px] font-semibold tracking-[-0.02em] text-ink">
              {stat.value}
            </p>
          </Card>
        ))}
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line p-4 lg:flex-row lg:items-center lg:justify-between">
          <Tabs
            value={filter}
            onChange={setFilter}
            items={[
              { value: "ALL", label: "All", count: grants.length },
              {
                value: "PENDING",
                label: "Pending",
                count: grants.filter(
                  (grant) =>
                    grant.status === "INTENT" || grant.status === "SUBMITTED"
                ).length,
              },
              { value: "CONFIRMED", label: "Confirmed", count: confirmed.length },
              {
                value: "FAILED",
                label: "Failed",
                count: grants.filter((grant) => grant.status === "FAILED").length,
              },
              {
                value: "EXPIRED",
                label: "Expired",
                count: grants.filter((grant) => grant.status === "EXPIRED").length,
              },
            ]}
          />
          <div className="flex items-center gap-2">
            <div className="relative flex-1 lg:w-[260px]">
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder="Search grants…"
              />
            </div>
          </div>
        </div>

        {fundLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 6 }).map((_, index) => (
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
        ) : grantsQuery.error && !isDemo && !grants.length ? (
          <ErrorState message={grantsQuery.error} onRetry={grantsQuery.refresh} />
        ) : grants.length === 0 ? (
          <EmptyState
            icon={<HandCoins className="size-5" aria-hidden="true" />}
            title={connected ? "No grants yet" : "Connect a wallet to see your grants"}
            description={
              connected
                ? "Your first grant will be signed by your wallet, relayed or submitted, then confirmed onchain."
                : "Connect the wallet that advises your fund to see its grant history."
            }
            action={
              connected ? (
                <Button size="sm" onClick={() => openWizard()}>
                  <Plus className="size-3.5" aria-hidden="true" />
                  Make your first grant
                </Button>
              ) : (
                <ButtonLink href="/fund" size="sm" variant="secondary">
                  <Wallet className="size-3.5" aria-hidden="true" />
                  Open your fund
                </ButtonLink>
              )
            }
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<Search className="size-5" aria-hidden="true" />}
            title="No grants match this view"
            description="Try a different status tab, clear the search, or create a new grant."
            action={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setFilter("ALL");
                  setSearch("");
                }}
              >
                Clear filters
              </Button>
            }
          />
        ) : (
          <>
            <div className="hidden md:block">
              <div className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_110px_110px_120px] items-center gap-3 border-b border-line bg-surface-3/60 px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.1em] text-[#94a1b8]">
                <span>Nonprofit</span>
                <span>Fund</span>
                <span className="text-right">Amount</span>
                <span>Status</span>
                <span className="text-right">Created</span>
              </div>
              <div className="divide-y divide-line">
                {filtered.map((grant) => (
                  <button
                    key={grant.id}
                    type="button"
                    onClick={() => setDrawerId(grant.id)}
                    className="grid w-full grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_110px_110px_120px] items-center gap-3 px-5 py-3 text-left transition-colors hover:bg-surface-3"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Avatar
                        name={grant.nonprofit?.name ?? "Nonprofit"}
                        seed={grant.nonprofitAddress}
                        size="sm"
                      />
                      <span className="min-w-0">
                        <span className="block truncate text-[12.5px] font-semibold text-ink">
                          {grant.nonprofit?.name ?? shortAddress(grant.nonprofitAddress, 5)}
                        </span>
                        <span className="block truncate text-[10.5px] text-muted">
                          {grant.memo || "No memo"}
                        </span>
                      </span>
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[11.5px] font-medium text-ink-soft">
                        {grant.fund?.name ?? shortAddress(grant.fundAddress, 5)}
                      </span>
                      <span className="block truncate font-mono text-[9.5px] text-[#94a1b8]">
                        {shortAddress(grant.fundAddress, 4)}
                      </span>
                    </span>
                    <span className="text-right">
                      <span className="block tabular text-[12.5px] font-semibold text-ink">
                        {grant.amountFormatted}
                      </span>
                      <span className="block text-[9.5px] font-medium uppercase tracking-[0.06em] text-muted">
                        tUSD8
                      </span>
                    </span>
                    <span>
                      <StatusBadge status={grant.status} />
                    </span>
                    <span className="flex items-center justify-end gap-1.5 text-right">
                      <span
                        className="text-[10.5px] text-muted"
                        title={formatDateTime(grant.createdAt)}
                      >
                        {timeAgo(grant.createdAt)}
                      </span>
                      {grant.txUrl ? (
                        <a
                          href={grant.txUrl}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(event) => event.stopPropagation()}
                          className="rounded p-1 text-[#94a1b8] hover:bg-white hover:text-[#2a5ce6]"
                          aria-label="View transaction"
                        >
                          <ExternalLink className="size-3" aria-hidden="true" />
                        </a>
                      ) : (
                        <ArrowRight className="size-3 text-[#c3ccde]" aria-hidden="true" />
                      )}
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
                  className="w-full px-4 py-3.5 text-left transition-colors active:bg-surface-3"
                >
                  <div className="flex items-start gap-3">
                    <Avatar
                      name={grant.nonprofit?.name ?? "Nonprofit"}
                      seed={grant.nonprofitAddress}
                      size="md"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="truncate text-[12.5px] font-semibold text-ink">
                          {grant.nonprofit?.name ?? shortAddress(grant.nonprofitAddress, 5)}
                        </p>
                        <StatusBadge status={grant.status} />
                      </div>
                      <p className="mt-0.5 truncate text-[10.5px] text-muted">
                        {grant.memo || "No memo"} · {timeAgo(grant.createdAt)}
                      </p>
                      <div className="mt-1.5 flex items-center justify-between">
                        <span className="tabular text-[13px] font-semibold text-ink">
                          {grant.amountFormatted}{" "}
                          <span className="text-[9.5px] font-medium text-muted">tUSD8</span>
                        </span>
                        <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#2a5ce6]">
                          Details
                          <ArrowRight className="size-3" aria-hidden="true" />
                        </span>
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-surface-3/50 px-4 py-2.5 text-[10.5px] text-muted">
              <span>
                Showing {filtered.length} of {grants.length} grants
              </span>
              <span className="flex items-center gap-1.5">
                Confirmed grants are final onchain
              </span>
            </div>
          </>
        )}
      </Card>

      {!isDemo && (
        <p className="flex items-start gap-1.5 text-[10.5px] leading-4 text-muted">
          <SlidersHorizontal className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
          Every row is an indexed record. A missing row can mean the cron indexer has not
          caught up yet, or that the transaction has not confirmed. Use the explorer link to
          verify the chain directly.
        </p>
      )}

      <GrantWizard
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        initialNonprofit={wizardSeed.nonprofit}
        initialAmount={wizardSeed.amount}
        onCreated={onCreated}
      />

      <GrantDrawer
        grantId={drawerId}
        initialGrant={drawerGrant}
        onClose={() => setDrawerId(null)}
        onGrantAgain={(grant) => {
          setDrawerId(null);
          openWizard({
            nonprofit: grant.nonprofit
              ? {
                  ...syntheticNonprofit(grant.nonprofitAddress),
                  name: grant.nonprofit.name,
                  payout: grant.nonprofit.payout,
                  slug: grant.nonprofit.slug,
                }
              : null,
            amount: grant.amountFormatted,
          });
        }}
      />
    </div>
  );
}
