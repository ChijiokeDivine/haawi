"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  Calendar,
  ExternalLink,
  Globe,
  HandCoins,
  Plus,
  ShieldAlert,
  Users,
} from "lucide-react";
import type { GrantDto, ListResponse, NonprofitDto } from "../_lib/types";
import { demoGrants } from "../_lib/demo";
import {
  formatCompact,
  formatDate,
  percentage,
  shortAddress,
  timeAgo,
} from "../_lib/format";
import { useApi } from "../_lib/hooks";
import { useApp } from "./app-provider";
import { useFund } from "./fund-provider";
import { StatusBadge } from "./shared";
import {
  AddressChip,
  Avatar,
  Badge,
  Button,
  Drawer,
  EmptyState,
  KeyValueRow,
  Skeleton,
} from "./ui";

export function NonprofitDrawer({
  nonprofit,
  onClose,
  onGrant,
}: {
  nonprofit: NonprofitDto | null;
  onClose: () => void;
  onGrant: (nonprofit: NonprofitDto) => void;
}) {
  const { preview } = useApp();
  const { fund, isDemo } = useFund();
  const grantsQuery = useApi<ListResponse<GrantDto>>(
    nonprofit ? `/api/grants?nonprofit=${nonprofit.address}&limit=100` : null
  );

  const grants = nonprofit
    ? grantsQuery.data?.data?.length
      ? grantsQuery.data.data
      : isDemo || preview
        ? demoGrants.filter(
            (grant) =>
              grant.nonprofitAddress.toLowerCase() === nonprofit.address.toLowerCase()
          )
        : []
    : [];

  const confirmed = grants.filter((grant) => grant.status === "CONFIRMED");
  const total = confirmed.reduce((sum, grant) => sum + Number(grant.amountFormatted), 0);
  const supporters = new Set(confirmed.map((grant) => grant.fundAddress)).size;
  const share = fund && !isDemo
    ? confirmed
        .filter((grant) => grant.fundAddress.toLowerCase() === fund.address.toLowerCase())
        .reduce((sum, grant) => sum + Number(grant.amountFormatted), 0)
    : 0;

  return (
    <Drawer
      open={Boolean(nonprofit)}
      onClose={onClose}
      title={nonprofit?.name ?? "Nonprofit"}
      description={
        nonprofit
          ? nonprofit.category
            ? `${nonprofit.category} · registered ${timeAgo(nonprofit.registeredAt)}`
            : `Registered ${timeAgo(nonprofit.registeredAt)}`
          : undefined
      }
      width="lg"
      footer={
        nonprofit ? (
          <>
            <Button variant="secondary" size="sm" onClick={onClose}>
              Close
            </Button>
            <Button size="sm" onClick={() => onGrant(nonprofit)}>
              <Plus className="size-3.5" aria-hidden="true" />
              Grant to this cause
            </Button>
          </>
        ) : undefined
      }
    >
      {nonprofit && (
        <div className="space-y-5">
          <div className="flex items-start gap-3">
            <Avatar name={nonprofit.name} seed={nonprofit.address} size="lg" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge tone={nonprofit.active ? "green" : "slate"} dot>
                  {nonprofit.active ? "Active" : "Inactive"}
                </Badge>
                <Badge tone="slate">Permissionless</Badge>
              </div>
              <p className="mt-2 text-[12px] leading-5 text-muted">
                {nonprofit.description ??
                  "No description was published with this registry entry."}
              </p>
              {nonprofit.website && (
                <a
                  href={nonprofit.website}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[#2a5ce6] hover:underline"
                >
                  <Globe className="size-3.5" aria-hidden="true" />
                  {nonprofit.website.replace(/^https?:\/\//, "").replace(/\/$/, "")}
                  <ExternalLink className="size-3" aria-hidden="true" />
                </a>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {[
              {
                label: "Received",
                value: `${formatCompact(total)}`,
                unit: "tUSD8",
                icon: HandCoins,
              },
              {
                label: "Grants",
                value: String(confirmed.length),
                unit: "confirmed",
                icon: Users,
              },
              {
                label: "Supporters",
                value: String(supporters),
                unit: "funds",
                icon: ShieldAlert,
              },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-xl border border-line bg-surface-3/60 p-3"
              >
                <stat.icon className="size-3.5 text-[#2a5ce6]" aria-hidden="true" />
                <p className="mt-1.5 tabular text-[15px] font-semibold text-ink">
                  {stat.value}
                </p>
                <p className="text-[9.5px] font-medium uppercase tracking-[0.05em] text-muted">
                  {stat.unit}
                </p>
              </div>
            ))}
          </div>

          {share > 0 && (
            <div className="rounded-xl border border-line p-3.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-muted">Your fund&apos;s share of confirmed grants</span>
                <span className="tabular font-semibold text-ink">
                  {percentage(share, total).toFixed(0)}%
                </span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-2">
                <div
                  className="h-full rounded-full bg-[#2a5ce6]"
                  style={{ width: `${percentage(share, total)}%` }}
                />
              </div>
            </div>
          )}

          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3">
            <ShieldAlert
              className="mt-0.5 size-4 shrink-0 text-amber-600"
              aria-hidden="true"
            />
            <p className="text-[11px] leading-5 text-amber-800">
              <span className="font-semibold">Unverified entry.</span> The registry does not
              confirm identity, charitable status, or payout ownership. Verify this cause
              independently before granting.
            </p>
          </div>

          <div className="rounded-xl border border-line px-4">
            <KeyValueRow label="Payout" mono>
              <AddressChip address={nonprofit.payout} explorerUrl={nonprofit.explorerUrl} />
            </KeyValueRow>
            <KeyValueRow label="Admin" mono>
              <AddressChip address={nonprofit.address} explorerUrl={nonprofit.explorerUrl} />
            </KeyValueRow>
            <KeyValueRow label="Metadata hash" mono>
              {shortAddress(nonprofit.metadataHash, 8)}
            </KeyValueRow>
            <KeyValueRow label="Registered">
              {nonprofit.registeredAt ? formatDate(nonprofit.registeredAt) : "—"}
            </KeyValueRow>
            {nonprofit.registeredTx && (
              <KeyValueRow label="Tx hash" mono>
                {shortAddress(nonprofit.registeredTx, 6)}
              </KeyValueRow>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between">
              <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#94a1b8]">
                Grant history
              </p>
              <Link
                href={`/grants?nonprofit=${nonprofit.address}`}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2a5ce6] hover:underline"
              >
                Open ledger
                <ArrowUpRight className="size-3" aria-hidden="true" />
              </Link>
            </div>

            {grantsQuery.loading && !grants.length ? (
              <div className="mt-3 space-y-2">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : grants.length === 0 ? (
              <EmptyState
                compact
                icon={<HandCoins className="size-5" aria-hidden="true" />}
                title="No grants yet"
                description="Be the first fund to support this cause. Every grant is signed by the advisor."
              />
            ) : (
              <div className="mt-3 divide-y divide-line rounded-xl border border-line">
                {grants.slice(0, 8).map((grant) => (
                  <Link
                    key={grant.id}
                    href={`/grants?grant=${grant.id}`}
                    className="flex items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-surface-3"
                  >
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-[#5c6b85]">
                      <Calendar className="size-3.5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[11.5px] font-medium text-ink">
                        {grant.fund?.name ?? shortAddress(grant.fundAddress, 5)}
                      </span>
                      <span className="block text-[10px] text-muted">
                        {timeAgo(grant.createdAt)} · {grant.memo || "No memo"}
                      </span>
                    </span>
                    <span className="text-right">
                      <span className="block tabular text-[11.5px] font-semibold text-ink">
                        {grant.amountFormatted}
                      </span>
                      <span className="mt-0.5 block">
                        <StatusBadge status={grant.status} />
                      </span>
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </Drawer>
  );
}
