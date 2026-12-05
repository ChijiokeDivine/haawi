"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  Check,
  CircleAlert,
  Clock3,
  ExternalLink,
  FileText,
  Link2,
  Plus,
  TriangleAlert,
} from "lucide-react";
import { useApi } from "../_lib/hooks";
import type { GrantDto } from "../_lib/types";
import {
  cn,
  formatDateTime,
  formatDeadline,
  shortAddress,
  timeAgo,
} from "../_lib/format";
import { useApp } from "./app-provider";
import { StatusBadge } from "./shared";
import {
  Badge,
  Button,
  CopyButton,
  Drawer,
  KeyValueRow,
  Skeleton,
} from "./ui";

export function GrantDrawer({
  grantId,
  initialGrant,
  onClose,
  onGrantAgain,
}: {
  grantId: string | null;
  initialGrant?: GrantDto | null;
  onClose: () => void;
  onGrantAgain?: (grant: GrantDto) => void;
}) {
  const { preview } = useApp();
  const query = useApi<GrantDto>(
    grantId && !grantId.startsWith("demo-") ? `/api/grants/${grantId}` : null
  );
  const grant = query.data ?? initialGrant ?? null;

  const timeline = grant
    ? [
        {
          label: "Intent created",
          detail: grant.createdAt,
          done: true,
        },
        {
          label: "Signed & submitted",
          detail: grant.txHash ? "Transaction broadcast" : "Waiting for a relayer or direct submission",
          done: Boolean(grant.txHash),
        },
        {
          label:
            grant.status === "FAILED"
              ? "Transaction failed"
              : grant.status === "EXPIRED"
                ? "Intent expired"
                : "Confirmed onchain",
          detail: grant.confirmedAt ?? grant.error ?? "Not confirmed yet",
          done: grant.status === "CONFIRMED",
          failed: grant.status === "FAILED" || grant.status === "EXPIRED",
        },
      ]
    : [];

  return (
    <Drawer
      open={Boolean(grantId)}
      onClose={onClose}
      title={grant ? grant.nonprofit?.name ?? "Grant" : "Grant details"}
      description={
        grant
          ? `${grant.amountFormatted} tUSD8 · created ${timeAgo(grant.createdAt)}`
          : "Loading the onchain record…"
      }
      width="lg"
      footer={
        grant ? (
          <>
            <Button variant="secondary" size="sm" onClick={onClose}>
              Close
            </Button>
            {onGrantAgain && (
              <Button size="sm" onClick={() => onGrantAgain(grant)}>
                <Plus className="size-3.5" aria-hidden="true" />
                Grant again
              </Button>
            )}
          </>
        ) : undefined
      }
    >
      {query.loading && !grant ? (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      ) : query.error && !grant ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-[12px] text-rose-700">
          {query.error}
        </div>
      ) : grant ? (
        <div className="space-y-5">
          <div className="rounded-2xl border border-line bg-surface-3/60 p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#94a1b8]">
                  Amount
                </p>
                <p className="mt-1 tabular text-[26px] font-semibold tracking-[-0.02em] text-ink">
                  {grant.amountFormatted}
                  <span className="ml-1.5 text-[13px] font-semibold text-muted">tUSD8</span>
                </p>
              </div>
              <StatusBadge status={grant.status} />
            </div>
            {grant.memo && (
              <p className="mt-3 flex items-start gap-1.5 border-t border-line pt-3 text-[12px] leading-5 text-ink-soft">
                <FileText className="mt-0.5 size-3.5 shrink-0 text-muted" aria-hidden="true" />
                {grant.memo}
              </p>
            )}
          </div>

          <div>
            <p className="mb-3 text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#94a1b8]">
              Status
            </p>
            <ol className="relative space-y-4 pl-1">
              {timeline.map((step, index) => (
                <li key={step.label} className="relative flex gap-3">
                  {index < timeline.length - 1 && (
                    <span className="absolute left-[9px] top-6 h-[calc(100%+2px)] w-px bg-line" />
                  )}
                  <span
                    className={cn(
                      "relative z-10 mt-0.5 flex size-[19px] shrink-0 items-center justify-center rounded-full border-2",
                      step.failed
                        ? "border-rose-500 bg-rose-50 text-rose-600"
                        : step.done
                          ? "border-emerald-500 bg-emerald-50 text-emerald-600"
                          : "border-[#cfd8ea] bg-white text-[#b0bbcd]"
                    )}
                  >
                    {step.failed ? (
                      <CircleAlert className="size-3" aria-hidden="true" />
                    ) : step.done ? (
                      <Check className="size-3" aria-hidden="true" />
                    ) : (
                      <Clock3 className="size-2.5" aria-hidden="true" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1 pb-1">
                    <p
                      className={cn(
                        "text-[12px] font-semibold",
                        step.failed ? "text-rose-700" : "text-ink"
                      )}
                    >
                      {step.label}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-4 text-muted">
                      {step.detail
                        ? step.detail.includes("T") && step.detail.includes(":")
                          ? formatDateTime(step.detail)
                          : step.detail
                        : "—"}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          {grant.error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3">
              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-rose-600" aria-hidden="true" />
              <div>
                <p className="text-[11.5px] font-semibold text-rose-800">Last error</p>
                <p className="mt-0.5 break-words text-[11.5px] leading-5 text-rose-700">
                  {grant.error}
                </p>
              </div>
            </div>
          )}

          <div className="rounded-xl border border-line px-4">
            <KeyValueRow label="Nonprofit">
              <Link
                href={`/nonprofits?address=${grant.nonprofitAddress}`}
                className="inline-flex items-center gap-1 font-medium text-[#2a5ce6] hover:underline"
              >
                {grant.nonprofit?.name ?? shortAddress(grant.nonprofitAddress, 5)}
                <ArrowUpRight className="size-3" aria-hidden="true" />
              </Link>
            </KeyValueRow>
            <KeyValueRow label="Payout" mono>
              {grant.nonprofit?.payout ?? "—"}
              <CopyButton value={grant.nonprofit?.payout ?? ""} label="Copy payout address" />
            </KeyValueRow>
            <KeyValueRow label="Fund" mono>
              {grant.fund?.name ?? shortAddress(grant.fundAddress, 5)}
              <CopyButton value={grant.fundAddress} label="Copy fund address" />
            </KeyValueRow>
            <KeyValueRow label="Signer" mono>
              {grant.signer ?? "—"}
              {grant.signer && <CopyButton value={grant.signer} label="Copy signer" />}
            </KeyValueRow>
            <KeyValueRow label="Grant ID" mono>
              {githubShort(grant.grantId, 8)}
              <CopyButton value={grant.grantId} label="Copy grant ID" />
            </KeyValueRow>
            <KeyValueRow label="Memo hash" mono>
              {githubShort(grant.memoHash, 8)}
              <CopyButton value={grant.memoHash} label="Copy memo hash" />
            </KeyValueRow>
            <KeyValueRow label="Created">{formatDateTime(grant.createdAt)}</KeyValueRow>
            {grant.confirmedAt && (
              <KeyValueRow label="Confirmed">{formatDateTime(grant.confirmedAt)}</KeyValueRow>
            )}
            {grant.status === "INTENT" && grant.expiresAt && (
              <KeyValueRow label="Expires">
                <Badge tone="amber">{formatDeadline(grant.expiresAt)}</Badge>
              </KeyValueRow>
            )}
            {grant.blockNumber && (
              <KeyValueRow label="Block">
                <span className="tabular">#{Number(grant.blockNumber).toLocaleString()}</span>
              </KeyValueRow>
            )}
            {grant.txHash && (
              <KeyValueRow label="Transaction" mono>
                {shortAddress(grant.txHash, 6)}
                <CopyButton value={grant.txHash} label="Copy transaction hash" />
              </KeyValueRow>
            )}
          </div>

          {grant.txUrl && (
            <a
              href={grant.txUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between rounded-xl border border-line bg-white px-3.5 py-3 text-[12px] font-semibold text-ink transition-colors hover:border-[#cfd8ea] hover:bg-surface-3"
            >
              <span className="flex items-center gap-2">
                <Link2 className="size-4 text-[#2a5ce6]" aria-hidden="true" />
                View transaction on Aevum
              </span>
              <ExternalLink className="size-3.5 text-muted" aria-hidden="true" />
            </a>
          )}

          {grant.status === "INTENT" && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5">
              <p className="flex items-start gap-2 text-[11.5px] leading-5 text-amber-800">
                <Clock3 className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                This intent was created but not submitted. Sign it again from the grant
                wizard before the deadline, or it will expire.
              </p>
            </div>
          )}

          {preview && (
            <p className="text-[10.5px] leading-4 text-muted">
              Preview data is illustrative. The same fields and statuses are returned by the
              real API once contracts are deployed.
            </p>
          )}
        </div>
      ) : null}
    </Drawer>
  );
}

function githubShort(value: string, chars: number): string {
  if (!value) return "—";
  return `${value.slice(0, chars + 2)}…${value.slice(-4)}`;
}
