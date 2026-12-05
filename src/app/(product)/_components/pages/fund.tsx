"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowDownToLine,
  ArrowRight,
  ArrowUpFromLine,
  ArrowUpRight,
  Check,
  HandCoins,
  Landmark,
  Lock,
  Plus,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";
import type { GrantDto, ListResponse } from "../../_lib/types";
import { demoGrants } from "../../_lib/demo";
import {
  cn,
  formatToken,
  percentage,
  shortAddress,
  timeAgo,
} from "../../_lib/format";
import { useApi } from "../../_lib/hooks";
import { useApp } from "../app-provider";
import { useFund } from "../fund-provider";
import { useWallet } from "../wallet-provider";
import { useToast } from "../toast-provider";
import {
  CreateFundModal,
  DepositModal,
  WithdrawModal,
} from "../fund-modals";
import { GrantDrawer } from "../grant-drawer";
import { GrantWizard } from "../grant-wizard";
import {
  Money,
  PageHeader,
  SectionLabel,
  StatusBadge,
} from "../shared";
import {
  AddressChip,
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

export function FundPage() {
  const { preview, config, contractsReady } = useApp();
  const {
    fund,
    funds,
    selectedAddress,
    selectFund,
    isDemo,
    loading,
    error,
    refresh,
  } = useFund();
  const { connected, connect, connecting } = useWallet();
  const { toast } = useToast();

  const [createOpen, setCreateOpen] = useState(false);
  const [depositOpen, setDepositOpen] = useState(false);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [drawerId, setDrawerId] = useState<string | null>(null);
  const [pending, setPending] = useState<"create" | "deposit" | "withdraw" | null>(
    null
  );

  const grantsQuery = useApi<ListResponse<GrantDto>>(
    fund && !isDemo ? `/api/grants?fund=${fund.address}&limit=100` : null,
    { pollMs: 30_000 }
  );

  const grants = useMemo(() => {
    const data = grantsQuery.data?.data ?? [];
    if (data.length > 0) return data;
    return isDemo || preview ? demoGrants : [];
  }, [grantsQuery.data, isDemo, preview]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("create") === "1") setPending("create");
    else if (params.get("deposit") === "1") setPending("deposit");
    else if (params.get("withdraw") === "1") setPending("withdraw");
    if (params.toString()) {
      window.history.replaceState({}, "", "/fund");
    }
  }, []);

  useEffect(() => {
    if (!pending) return;
    if (pending === "create") {
      setCreateOpen(true);
      setPending(null);
      return;
    }
    if (fund) {
      if (pending === "deposit") setDepositOpen(true);
      if (pending === "withdraw") setWithdrawOpen(true);
      setPending(null);
    }
  }, [pending, fund]);

  const deposited = Number(fund?.totalDeposited ?? 0);
  const granted = Number(fund?.totalGranted ?? 0);
  const confirmed = grants.filter((grant) => grant.status === "CONFIRMED");
  const recent = grants.slice(0, 5);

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

  return (
    <div className="space-y-6">
      <PageHeader
        title={fund ? fund.name : "Open your giving fund"}
        actions={
          fund ? (
            <>
              <Button
                variant="secondary"
                size="md"
                onClick={() => setDepositOpen(true)}
              >
                <ArrowDownToLine className="size-3.5" aria-hidden="true" />
                Deposit
              </Button>
              <Button
                variant="secondary"
                size="md"
                onClick={() => setWithdrawOpen(true)}
              >
                <ArrowUpFromLine className="size-3.5" aria-hidden="true" />
                Withdraw
              </Button>
              <Button size="md" onClick={() => setWizardOpen(true)}>
                <Plus className="size-3.5" aria-hidden="true" />
                New grant
              </Button>
            </>
          ) : (
            <Button size="md" onClick={() => setCreateOpen(true)}>
              <Landmark className="size-3.5" aria-hidden="true" />
              Open a fund
            </Button>
          )
        }
      />

      {funds.length > 1 && (
        <div className="scrollbar-none -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {funds.map((item) => (
            <button
              key={item.address}
              type="button"
              onClick={() => selectFund(item.address)}
              className={cn(
                "flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2 text-left transition-colors",
                item.address === selectedAddress
                  ? "border-[#2a5ce6] bg-[#eef2ff]/60"
                  : "border-line bg-white hover:border-[#cfd8ea]"
              )}
            >
              <Landmark
                className={cn(
                  "size-3.5",
                  item.address === selectedAddress ? "text-[#2a5ce6]" : "text-muted"
                )}
                aria-hidden="true"
              />
              <span>
                <span className="block max-w-[160px] truncate text-[11.5px] font-semibold text-ink">
                  {item.name}
                </span>
                <span className="block text-[9.5px] text-muted">
                  {formatToken(item.balance)} tUSD8
                </span>
              </span>
              {item.address === selectedAddress && (
                <Check className="size-3.5 text-[#2a5ce6]" aria-hidden="true" />
              )}
            </button>
          ))}
        </div>
      )}

      {error && !isDemo && (
        <Card className="border-rose-200 bg-rose-50/40">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <p className="text-[12px] text-rose-700">
              Could not load your fund: {error}
            </p>
            <Button variant="secondary" size="sm" onClick={refresh}>
              Retry
            </Button>
          </div>
        </Card>
      )}

      {loading && !fund ? (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(300px,1fr)]">
          <Skeleton className="h-[260px] rounded-2xl" />
          <Skeleton className="h-[260px] rounded-2xl" />
        </div>
      ) : !fund ? (
        <>
          <Card>
            <EmptyState
              icon={<Landmark className="size-5" aria-hidden="true" />}
              title="No fund yet"
              description="Open a fund to start giving."
              action={
                connected ? (
                  <Button onClick={() => setCreateOpen(true)}>
                    <Landmark className="size-3.5" aria-hidden="true" />
                    Open a fund
                  </Button>
                ) : (
                  <Button onClick={() => void handleConnect()} loading={connecting}>
                    <Wallet className="size-3.5" aria-hidden="true" />
                    Connect wallet
                  </Button>
                )
              }
            />
          </Card>
        </>
      ) : (
        <>
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(300px,1fr)]">
            <Card>
              <div className="p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <SectionLabel>Available to give</SectionLabel>
                    <p className="mt-2 tabular text-[36px] font-semibold leading-none tracking-[-0.03em] text-ink sm:text-[42px]">
                      <Money value={fund.balance ?? "0"} symbol="" />
                      <span className="ml-2 text-[13px] font-semibold text-muted">tUSD8</span>
                    </p>
                  </div>
                  <AddressChip address={fund.address} explorerUrl={fund.explorerUrl} />
                </div>

                <div className="mt-5">
                  <div className="flex items-center justify-between text-[10.5px] text-muted">
                    <span>Granted from this fund</span>
                    <span className="tabular font-semibold text-ink">
                      {percentage(granted, deposited).toFixed(0)}%
                    </span>
                  </div>
                  <Progress
                    value={percentage(granted, deposited)}
                    className="mt-1.5 h-2"
                  />
                </div>

                <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-line bg-white p-3">
                    <p className="text-[10px] font-medium text-muted">Total deposited</p>
                    <p className="mt-1 tabular text-[14px] font-semibold text-ink">
                      {formatToken(fund.totalDeposited)} tUSD8
                    </p>
                  </div>
                  <div className="rounded-xl border border-line bg-white p-3">
                    <p className="text-[10px] font-medium text-muted">Total granted</p>
                    <p className="mt-1 tabular text-[14px] font-semibold text-ink">
                      {formatToken(fund.totalGranted)} tUSD8
                    </p>
                  </div>
                  <div className="col-span-2 rounded-xl border border-line bg-white p-3 sm:col-span-1">
                    <p className="text-[10px] font-medium text-muted">Grants signed</p>
                    <p className="mt-1 tabular text-[14px] font-semibold text-ink">
                      {fund.grantCount ?? confirmed.length}
                    </p>
                  </div>
                </div>

              </div>
            </Card>

            <Card>
              <CardHeader title="Fund details" />
              <div className="divide-y divide-line px-4">
                <div className="py-3">
                  <p className="text-[10.5px] text-muted">Advisor wallet</p>
                  <div className="mt-1">
                    <AddressChip
                      address={fund.advisor}
                      explorerUrl={`${config?.chain.explorerUrl ?? "https://explorer-test.qday.info"}/address/${fund.advisor}`}
                    />
                  </div>
                </div>
                <div className="py-3">
                  <p className="text-[10.5px] text-muted">Fund contract</p>
                  <div className="mt-1">
                    <AddressChip address={fund.address} explorerUrl={fund.explorerUrl} />
                  </div>
                </div>
                <div className="flex items-center justify-between py-3">
                  <span className="text-[11.5px] text-muted">Created</span>
                  <span className="text-[11.5px] font-medium text-ink">
                    {new Date(fund.createdAt).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </span>
                </div>
                <div className="flex items-center justify-between py-3">
                  <span className="text-[11.5px] text-muted">Grants</span>
                  <span className="text-[11.5px] font-medium text-ink">
                    {fund.grantCount ?? grants.length}
                  </span>
                </div>
              </div>
              <div className="border-t border-line p-3">
                <a
                  href={fund.explorerUrl ?? "#"}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-[11.5px] font-semibold text-[#2a5ce6] transition-colors hover:bg-[#eef2ff]"
                >
                  Open fund on explorer
                  <ArrowUpRight className="size-3" aria-hidden="true" />
                </a>
              </div>
            </Card>
          </div>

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
                <div className="space-y-3 p-5">
                  {Array.from({ length: 4 }).map((_, index) => (
                    <div key={index} className="flex items-center gap-3">
                      <Skeleton className="size-9 rounded-[10px]" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-3 w-1/3" />
                        <Skeleton className="h-2.5 w-1/4" />
                      </div>
                      <Skeleton className="h-6 w-20" />
                    </div>
                  ))}
                </div>
              ) : grantsQuery.error && !isDemo && !grants.length ? (
                <ErrorState
                  compact
                  message={grantsQuery.error}
                  onRetry={grantsQuery.refresh}
                />
              ) : recent.length === 0 ? (
                <EmptyState
                  compact
                  icon={<HandCoins className="size-5" aria-hidden="true" />}
                  title="This fund has not granted yet"
                  action={
                    <Button size="sm" onClick={() => setWizardOpen(true)}>
                      <Plus className="size-3.5" aria-hidden="true" />
                      Make a grant
                    </Button>
                  }
                />
              ) : (
                <div className="divide-y divide-line">
                  {recent.map((grant) => (
                    <button
                      key={grant.id}
                      type="button"
                      onClick={() => setDrawerId(grant.id)}
                      className="flex w-full items-center gap-3 px-5 py-3 text-left transition-colors hover:bg-surface-3"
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
                      <div className="text-right">
                        <p className="tabular text-[12.5px] font-semibold text-ink">
                          {grant.amountFormatted}{" "}
                          <span className="text-[9.5px] font-medium text-muted">tUSD8</span>
                        </p>
                        <div className="mt-0.5 flex justify-end">
                          <StatusBadge status={grant.status} />
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
          </Card>
        </>
      )}

      <CreateFundModal open={createOpen} onClose={() => setCreateOpen(false)} />
      <DepositModal open={depositOpen} onClose={() => setDepositOpen(false)} fund={fund} />
      <WithdrawModal
        open={withdrawOpen}
        onClose={() => setWithdrawOpen(false)}
        fund={fund}
      />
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
        initialGrant={grants.find((grant) => grant.id === drawerId) ?? null}
        onClose={() => setDrawerId(null)}
      />
    </div>
  );
}
