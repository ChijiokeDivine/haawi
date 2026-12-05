"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowRight,
  BookOpen,
  Code2,
  Droplets,
  ExternalLink,
  Eye,
  EyeOff,
  HandCoins,
  Landmark,
  LayoutDashboard,
  LifeBuoy,
  Plus,
  Search,
  Settings2,
  Users,
  Wallet,
} from "lucide-react";
import { cn } from "../_lib/format";
import { FAUCET_URL, EXPLORER_URL } from "../_lib/wallet";
import { useApp } from "./app-provider";
import { useWallet } from "./wallet-provider";
import { Modal, Kbd } from "./ui";

interface CommandItem {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon: typeof LayoutDashboard;
  keywords: string[];
  run: () => void;
}

export function CommandPalette({
  open,
  onClose,
  onOpenSettings,
  onOpenHelp,
}: {
  open: boolean;
  onClose: () => void;
  onOpenSettings: () => void;
  onOpenHelp: () => void;
}) {
  const router = useRouter();
  const { hideBalances, setHideBalances } = useApp();
  const { connect, connected, disconnect, address } = useWallet();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);

  const go = useCallback(
    (href: string) => {
      onClose();
      router.push(href);
    },
    [onClose, router]
  );

  const items = useMemo<CommandItem[]>(() => {
    const navigation: CommandItem[] = [
      {
        id: "overview",
        group: "Navigate",
        label: "Overview",
        hint: "Balance, impact, recent grants",
        icon: LayoutDashboard,
        keywords: ["dashboard", "home", "summary"],
        run: () => go("/dashboard"),
      },
      {
        id: "fund",
        group: "Navigate",
        label: "Giving fund",
        hint: "Deposit, withdraw, fund details",
        icon: Landmark,
        keywords: ["wallet", "balance", "deposit", "withdraw"],
        run: () => go("/fund"),
      },
      {
        id: "grants",
        group: "Navigate",
        label: "Grants",
        hint: "Every grant and its status",
        icon: HandCoins,
        keywords: ["payments", "giving", "history"],
        run: () => go("/grants"),
      },
      {
        id: "nonprofits",
        group: "Navigate",
        label: "Nonprofits",
        hint: "Browse the permissionless registry",
        icon: Users,
        keywords: ["registry", "charity", "cause", "directory"],
        run: () => go("/nonprofits"),
      },
      {
        id: "activity",
        group: "Navigate",
        label: "Activity & audit",
        hint: "The full giving ledger",
        icon: Activity,
        keywords: ["ledger", "history", "csv", "export"],
        run: () => go("/activity"),
      },
      {
        id: "developers",
        group: "Navigate",
        label: "Developers",
        hint: "API health, endpoints, config",
        icon: Code2,
        keywords: ["api", "docs", "openapi", "health", "network"],
        run: () => go("/developers"),
      },
    ];

    const actions: CommandItem[] = [
      {
        id: "new-grant",
        group: "Actions",
        label: "Make a grant",
        hint: "Sign a new grant with your wallet",
        icon: Plus,
        keywords: ["new", "send", "give", "donate"],
        run: () => go("/grants?new=1"),
      },
      {
        id: "deposit",
        group: "Actions",
        label: "Deposit tUSD8",
        hint: "Move tUSD8 into your fund",
        icon: Landmark,
        keywords: ["add", "fund", "top up", "approve"],
        run: () => go("/fund?deposit=1"),
      },
      {
        id: "register-nonprofit",
        group: "Actions",
        label: "Register a nonprofit",
        hint: "Open registry, no approval needed",
        icon: Users,
        keywords: ["new", "registry", "charity", "onboard"],
        run: () => go("/nonprofits?register=1"),
      },
      {
        id: "hide-balances",
        group: "Actions",
        label: hideBalances ? "Show balances" : "Hide balances",
        hint: "Mask amounts on screen",
        icon: hideBalances ? Eye : EyeOff,
        keywords: ["privacy", "mask", "amounts"],
        run: () => {
          setHideBalances(!hideBalances);
          onClose();
        },
      },
      {
        id: "wallet",
        group: "Actions",
        label: connected
          ? `Disconnect ${address ? `${address.slice(0, 6)}…${address.slice(-4)}` : "wallet"}`
          : "Connect wallet",
        hint: connected ? "Forget this wallet in the browser" : "Use an injected wallet",
        icon: Wallet,
        keywords: ["connect", "account", "metamask"],
        run: () => {
          if (connected) disconnect();
          else void connect();
          onClose();
        },
      },
      {
        id: "settings",
        group: "Actions",
        label: "Open settings",
        hint: "Preferences, network, wallet",
        icon: Settings2,
        keywords: ["preferences", "theme", "network"],
        run: () => {
          onClose();
          onOpenSettings();
        },
      },
      {
        id: "help",
        group: "Actions",
        label: "Help & resources",
        hint: "Docs, faucet, explorer",
        icon: LifeBuoy,
        keywords: ["support", "docs", "faq", "contact"],
        run: () => {
          onClose();
          onOpenHelp();
        },
      },
    ];

    const resources: CommandItem[] = [
      {
        id: "openapi",
        group: "Resources",
        label: "OpenAPI document",
        hint: "/api/openapi",
        icon: BookOpen,
        keywords: ["api", "reference", "swagger", "json"],
        run: () => {
          window.open("/api/openapi", "_blank", "noreferrer");
          onClose();
        },
      },
      {
        id: "faucet",
        group: "Resources",
        label: "Faucet",
        hint: "Get tQDAY and tUSD8",
        icon: Droplets,
        keywords: ["gas", "tokens", "fund"],
        run: () => {
          window.open(FAUCET_URL, "_blank", "noreferrer");
          onClose();
        },
      },
      {
        id: "explorer",
        group: "Resources",
        label: "Aevum block explorer",
        hint: EXPLORER_URL.replace("https://", ""),
        icon: ExternalLink,
        keywords: ["chain", "transactions", "blocks"],
        run: () => {
          window.open(EXPLORER_URL, "_blank", "noreferrer");
          onClose();
        },
      },
    ];

    return [...navigation, ...actions, ...resources];
  }, [
    address,
    connect,
    connected,
    disconnect,
    go,
    hideBalances,
    onClose,
    onOpenHelp,
    onOpenSettings,
    setHideBalances,
  ]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return items;
    return items.filter((item) =>
      [item.label, item.hint ?? "", ...item.keywords]
        .join(" ")
        .toLowerCase()
        .includes(needle)
    );
  }, [items, query]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setSelected(0);
  }, [open]);

  useEffect(() => {
    setSelected(0);
  }, [query]);

  const groups = filtered.reduce<Record<string, CommandItem[]>>((accumulator, item) => {
    accumulator[item.group] = accumulator[item.group] ?? [];
    accumulator[item.group].push(item);
    return accumulator;
  }, {});

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setSelected((index) => Math.min(index + 1, filtered.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setSelected((index) => Math.max(index - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const item = filtered[selected];
      if (item) item.run();
    }
  };

  let flatIndex = -1;

  return (
    <Modal open={open} onClose={onClose} size="md" hideClose>
      <div className="-mx-5 -my-5 sm:-mx-6 sm:-my-5">
        <div className="flex items-center gap-3 border-b border-line px-4 py-3.5">
          <Search className="size-4 shrink-0 text-muted" aria-hidden="true" />
          <input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search pages, actions, and resources…"
            aria-label="Command palette search"
            className="min-w-0 flex-1 bg-transparent text-[13.5px] text-ink outline-none placeholder:text-[#9aa7bd]"
          />
         
        </div>

        <div className="scrollbar-slim max-h-[380px] overflow-y-auto p-2">
          {filtered.length === 0 && (
            <div className="px-3 py-10 text-center">
              <p className="text-[12.5px] font-semibold text-ink">No matches</p>
              <p className="mt-1 text-[11.5px] text-muted">
                Try “grant”, “deposit”, “network”, or “settings”.
              </p>
            </div>
          )}
          {Object.entries(groups).map(([group, groupItems]) => (
            <div key={group} className="mb-1.5">
              <p className="px-2 py-1.5 text-[9.5px] font-bold uppercase tracking-[0.13em] text-[#94a1b8]">
                {group}
              </p>
              {groupItems.map((item) => {
                flatIndex += 1;
                const index = flatIndex;
                const active = index === selected;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => setSelected(index)}
                    onClick={item.run}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors",
                      active ? "bg-[#eef2ff]" : "hover:bg-surface-3"
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-8 shrink-0 items-center justify-center rounded-lg",
                        active
                          ? "bg-white text-[#2a5ce6] shadow-sm"
                          : "bg-surface-3 text-[#7a8aa3]"
                      )}
                    >
                      <item.icon className="size-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12.5px] font-semibold text-ink">
                        {item.label}
                      </span>
                      {item.hint && (
                        <span className="block truncate text-[11px] text-muted">
                          {item.hint}
                        </span>
                      )}
                    </span>
                    <ArrowRight
                      className={cn(
                        "size-3.5 shrink-0",
                        active ? "text-[#2a5ce6]" : "text-[#c3ccde]"
                      )}
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
          ))}
        </div>

   
      </div>
    </Modal>
  );
}
