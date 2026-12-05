"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, HandCoins, ArrowRight } from "lucide-react";
import { cn, timeAgo } from "../_lib/format";
import { demoGrants } from "../_lib/demo";
import { useApi, useClickOutside } from "../_lib/hooks";
import type { GrantDto, ListResponse } from "../_lib/types";
import { useApp } from "./app-provider";
import { useFund } from "./fund-provider";
import { StatusBadge } from "./shared";
import { EmptyState } from "./ui";

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const ref = useClickOutside<HTMLDivElement>(() => setOpen(false), open);
  const router = useRouter();
  const { preview } = useApp();
  const { isDemo } = useFund();
  const { data } = useApi<ListResponse<GrantDto>>("/api/grants?limit=8", {
    pollMs: 60_000,
  });

  const items =
    data?.data?.length && !(preview && isDemo)
      ? data.data
      : preview
        ? demoGrants.slice(0, 6)
        : [];
  const pending = items.filter(
    (item) => item.status === "INTENT" || item.status === "SUBMITTED"
  ).length;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label="Notifications"
        aria-expanded={open}
        className="relative flex size-9 items-center justify-center rounded-full border border-line bg-white text-[#5c6b85] shadow-[0_1px_2px_rgba(11,30,63,0.05)] transition-colors hover:border-[#cfd8ea] hover:bg-surface-3 hover:text-ink focus-ring"
      >
        <Bell className="size-4" aria-hidden="true" />
        {pending > 0 && (
          <span className="absolute right-1.5 top-1.5 flex size-2 rounded-full bg-[#2a5ce6] ring-2 ring-white" />
        )}
      </button>

      {open && (
        <div className="fixed inset-x-3 top-16 z-[70] overflow-hidden rounded-2xl border border-line bg-white shadow-[0_24px_60px_-20px_rgba(11,30,63,0.4)] animate-scale-in sm:absolute sm:inset-x-auto sm:right-0 sm:top-[calc(100%+8px)] sm:w-[340px]">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <div>
              <p className="text-[12.5px] font-semibold text-ink">Notifications</p>
              <p className="text-[10.5px] text-muted">
                {pending > 0 ? `${pending} grant${pending === 1 ? "" : "s"} awaiting confirmation` : "All caught up"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                router.push("/activity");
              }}
              className="text-[11px] font-semibold text-[#2a5ce6] hover:underline"
            >
              View all
            </button>
          </div>

          {items.length === 0 ? (
            <EmptyState
              compact
              icon={<Bell className="size-5" aria-hidden="true" />}
              title="No activity yet"
              description="Grant updates will appear here as soon as you start giving."
            />
          ) : (
            <div className="max-h-[320px] overflow-y-auto">
              {items.slice(0, 6).map((grant) => (
                <button
                  key={grant.id}
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    router.push(`/grants?grant=${grant.id}`);
                  }}
                  className="flex w-full items-start gap-3 border-b border-line px-4 py-3 text-left transition-colors last:border-0 hover:bg-surface-3"
                >
                  <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-[#eef2ff] text-[#2a5ce6]">
                    <HandCoins className="size-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-[12px] font-semibold text-ink">
                        {grant.nonprofit?.name ?? "Nonprofit"}
                      </span>
                      <StatusBadge status={grant.status} />
                    </span>
                    <span className="mt-0.5 block truncate text-[11px] text-muted">
                      {grant.amountFormatted} tUSD8 · {timeAgo(grant.createdAt)}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )}

          <div className="border-t border-line p-1.5">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                router.push("/grants?new=1");
              }}
              className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-[12px] font-semibold text-ink-soft transition-colors hover:bg-surface-3 hover:text-ink"
            >
              Make a new grant
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export { cn };
