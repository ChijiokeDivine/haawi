"use client";

import type { ReactNode } from "react";
import type { GrantStatus } from "../_lib/types";
import {
  STATUS_META,
  cn,
  formatToken,
  timeAgo,
} from "../_lib/format";
import { useApp } from "./app-provider";
import { Badge, type BadgeTone } from "./ui";

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  className,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-row items-end justify-between gap-4 sm:flex-row sm:items-end sm:justify-between",
        className
      )}
    >
      <div className="min-w-0">
        {eyebrow && (
          <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#2a5ce6]">
            {eyebrow}
          </p>
        )}
        <h1 className="text-[24px] font-semibold leading-[1.15] tracking-[-0.025em] text-ink sm:text-[28px]">
          {title}
        </h1>
        {description && (
          <p className="mt-1.5 max-w-[640px] text-[13px] leading-6 text-muted">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function StatusBadge({
  status,
  className,
}: {
  status: GrantStatus;
  className?: string;
}) {
  const meta = STATUS_META[status];
  return (
    <Badge tone={meta.tone as BadgeTone} dot className={className}>
      {meta.label}
    </Badge>
  );
}

export function Money({
  value,
  symbol = "tUSD8",
  decimals = 2,
  className,
  symbolClassName,
  hide = false,
}: {
  value: string | number | null | undefined;
  symbol?: string;
  decimals?: number;
  className?: string;
  symbolClassName?: string;
  hide?: boolean;
}) {
  const { hideBalances, masked } = useApp();
  const shouldHide = hide || hideBalances;
  return (
    <span className={cn("tabular", className)}>
      {shouldHide ? masked : formatToken(value, decimals)}
      {symbol && (
        <span className={cn("ml-1 text-[0.72em] font-semibold text-muted", symbolClassName)}>
          {symbol}
        </span>
      )}
    </span>
  );
}

export function Amount({
  value,
  sign = "+",
  className,
}: {
  value: string | number | null | undefined;
  sign?: "+" | "−" | "";
  className?: string;
}) {
  const { hideBalances, masked } = useApp();
  return (
    <span className={cn("tabular font-semibold text-ink", className)}>
      {hideBalances ? masked : `${sign}${formatToken(value, 2)}`}
      {!hideBalances && <span className="ml-1 text-[0.72em] font-medium text-muted">tUSD8</span>}
    </span>
  );
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <p className="text-[10.5px] font-bold uppercase tracking-[0.13em] text-[#8a97ad]">
      {children}
    </p>
  );
}

export function KeyValue({
  label,
  value,
  mono,
  action,
}: {
  label: string;
  value: ReactNode;
  mono?: boolean;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-3 py-2.5">
      <span className="text-[12px] text-muted">{label}</span>
      <span
        className={cn(
          "flex min-w-0 items-center gap-1.5 text-right text-[12.5px] font-medium text-ink",
          mono && "font-mono text-[11.5px]"
        )}
      >
        <span className="truncate">{value}</span>
        {action}
      </span>
    </div>
  );
}

export function LivePill({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700",
        className
      )}
    >
      <span className="status-dot size-1.5 rounded-full bg-emerald-500" />
      Live
    </span>
  );
}

export function RelativeTime({ value }: { value: string | null }) {
  return (
    <span title={value ? new Date(value).toLocaleString() : undefined}>
      {timeAgo(value)}
    </span>
  );
}
