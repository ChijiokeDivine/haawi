"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Activity,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronDown,
  Code2,
  Droplets,
  ExternalLink,
  HandCoins,
  Landmark,
  LayoutDashboard,
  LifeBuoy,
  Plus,
  Settings2,
  Users,
} from "lucide-react";
import { cn, avatarColor, shortAddress } from "../_lib/format";
import { EXPLORER_URL, FAUCET_URL } from "../_lib/wallet";
import { useClickOutside } from "../_lib/hooks";
import { useFund } from "./fund-provider";
import { useWallet } from "./wallet-provider";
import { Logo } from "./logo";
import { Button, Tooltip } from "./ui";

const WORKSPACE_NAV = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { label: "Giving fund", href: "/fund", icon: Landmark },
  { label: "Grants", href: "/grants", icon: HandCoins },
  { label: "Nonprofits", href: "/nonprofits", icon: Users },
];

const LEDGER_NAV = [
  { label: "Activity", href: "/activity", icon: Activity },
  { label: "Developers", href: "/developers", icon: Code2 },
];
const ACTIVE_GRAIN =
  "bg-[image:url(data:image/svg+xml,%3Csvg%20xmlns=%27http://www.w3.org/2000/svg%27%20width=%27160%27%20height=%27160%27%3E%3Cfilter%20id=%27n%27%3E%3CfeTurbulence%20type=%27fractalNoise%27%20baseFrequency=%270.45%27%20numOctaves=%272%27%20stitchTiles=%27stitch%27/%3E%3CfeColorMatrix%20values=%270%200%200%200%200.23%200%200%200%200%200.4%200%200%200%200%200.9%200.6%200%200%200%20-0.2%27/%3E%3C/filter%3E%3Crect%20width=%27100%25%27%20height=%27100%25%27%20filter=%27url%28%23n%29%27/%3E%3C/svg%3E)] bg-[length:160px_160px]";
const RESOURCE_LINKS = [
  { label: "API reference", href: "/api/openapi", icon: BookOpen, external: true },
  { label: "Faucet", href: FAUCET_URL, icon: Droplets, external: true },
  { label: "Aevum explorer", href: EXPLORER_URL, icon: ExternalLink, external: true },
];

function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function WalletIdenticon({ address, size = 22 }: { address: string; size?: number }) {
  const colors = avatarColor(address);
  const cells = address.slice(2, 18).match(/.{2}/g) ?? [];
  return (
    <span
      className="grid shrink-0 grid-cols-3 gap-[1.5px] rounded-full p-[3px]"
      style={{ width: size, height: size, backgroundColor: colors.bg }}
      aria-hidden="true"
    >
      {cells.slice(0, 9).map((cell, index) => (
        <span
          key={index}
          className="rounded-[1px]"
          style={{
            backgroundColor:
              Number.parseInt(cell, 16) % 3 === 0 ? colors.fg : "transparent",
            opacity: Number.parseInt(cell, 16) % 4 === 0 ? 0.55 : 1,
          }}
        />
      ))}
    </span>
  );
}

function FundSwitcher({ onNavigate }: { onNavigate?: () => void }) {
  const { funds, fund, selectedAddress, selectFund } = useFund();
  const { connected } = useWallet();
  const [open, setOpen] = useState(false);
  const ref = useClickOutside<HTMLDivElement>(() => setOpen(false), open);

  if (!connected) return null;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex w-full items-center gap-2.5 rounded-lg border border-line bg-white px-2.5 py-2 text-left shadow-[0_1px_2px_rgba(11,30,63,0.05)] transition-colors hover:border-[#cfd8ea] hover:bg-surface-3 focus-ring"
      >
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#eef2ff] text-[#2a5ce6]">
          <Landmark className="size-4" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[12.5px] font-semibold text-ink">
            {fund?.name ?? "No fund yet"}
          </span>
          <span className="block truncate text-[10.5px] text-muted">
            {fund ? shortAddress(fund.address, 5) : "Open your first giving fund"}
          </span>
        </span>
        <ChevronDown
          className={cn(
            "size-3.5 shrink-0 text-muted transition-transform",
            open && "rotate-180"
          )}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 overflow-hidden rounded-lg border border-line bg-white p-1.5 shadow-[0_18px_40px_-16px_rgba(11,30,63,0.35)] animate-scale-in"
        >
          <p className="px-2 py-1.5 text-[9.5px] font-bold uppercase tracking-[0.13em] text-[#94a1b8]">
            Your funds
          </p>
          {funds.length === 0 && (
            <p className="px-2 py-2 text-[11.5px] text-muted">
              No fund indexed yet for this wallet.
            </p>
          )}
          {funds.map((item) => (
            <button
              key={item.address}
              type="button"
              role="menuitem"
              onClick={() => {
                selectFund(item.address);
                setOpen(false);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[12px] text-ink-soft transition-colors hover:bg-surface-3"
            >
              <span className="min-w-0 flex-1 truncate">{item.name}</span>
              {item.address === selectedAddress && (
                <Check className="size-3.5 text-[#2a5ce6]" aria-hidden="true" />
              )}
            </button>
          ))}
          <Link
            href="/fund?create=1"
            onClick={() => {
              setOpen(false);
              onNavigate?.();
            }}
            className="mt-1 flex items-center gap-1.5 rounded-lg border-t border-line px-2 py-2 text-[12px] font-semibold text-[#2a5ce6] hover:bg-[#eef2ff]/60"
          >
            <Plus className="size-3.5" aria-hidden="true" />
            Open a new fund
          </Link>
        </div>
      )}
    </div>
  );
}

function NavItem({
  href,
  label,
  icon: Icon,
  active,
  onNavigate,
}: {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  active: boolean;
  onNavigate?: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex items-center gap-2.5 rounded-sm px-2.5 py-2 text-[12.5px] font-medium transition-colors",
        active
          ? "bg-[#eef2ff] font-semibold text-[#1f4ed1]"
          : "text-[#5c6b85] hover:bg-surface-3 hover:text-ink",
        active && ACTIVE_GRAIN
      )}
    >
      {active && (
        <span className="" />
      )}
      <Icon
        className={cn(
          "size-[16px] shrink-0",
          active ? "text-[#2a5ce6]" : "text-[#8b99b0] group-hover:text-[#5c6b85]"
        )}
        aria-hidden="true"
      />
      {label}
    </Link>
  );
}

export function Sidebar({
  onOpenSettings,
  onOpenHelp,
  onNavigate,
  reserveClose = false,
}: {
  onOpenSettings: () => void;
  onOpenHelp: () => void;
  onNavigate?: () => void;
  reserveClose?: boolean;
}) {
  const pathname = usePathname();
  const { address, connected } = useWallet();

  return (
    <div className="flex h-full min-h-0 flex-col bg-white">
      <div
        className={cn(
          "flex h-[68px] shrink-0 items-center justify-between px-4",
          reserveClose && "pr-12"
        )}
      >
        <Logo />
      </div>

      <div className="px-3">
        <FundSwitcher onNavigate={onNavigate} />
      </div>

      <nav className="scrollbar-none mt-4 min-h-0 flex-1 overflow-y-auto px-3 pb-4">
      
        <div className="space-y-1.5">
          {WORKSPACE_NAV.map((item) => (
            <NavItem
              key={item.href}
              {...item}
              active={isActive(pathname, item.href)}
              onNavigate={onNavigate}
            />
          ))}
        </div>

        <div className="mt-6 space-y-1.5">
          {LEDGER_NAV.map((item) => (
            <NavItem
              key={item.href}
              {...item}
              active={isActive(pathname, item.href)}
              onNavigate={onNavigate}
            />
          ))}
        </div>

        <div className="mt-6 space-y-1.5">
          {RESOURCE_LINKS.map((item) => (
            <a
              key={item.label}
              href={item.href}
              target={item.external ? "_blank" : undefined}
              rel={item.external ? "noreferrer" : undefined}
              className="group flex items-center gap-2.5 rounded-[6px] px-2.5 py-2 text-[12.5px] font-medium text-[#5c6b85] transition-colors hover:bg-surface-3 hover:text-ink"
            >
              <item.icon className="size-[16px] shrink-0 text-[#8b99b0]" aria-hidden="true" />
              {item.label}
              <ArrowUpRight
                className="ml-auto size-3 text-[#b0bbcd] opacity-0 transition-opacity group-hover:opacity-100"
                aria-hidden="true"
              />
            </a>
          ))}
        </div>
      </nav>

      <div className="shrink-0 space-y-2 border-t border-line p-3">
       

        <div className="flex gap-1">
          <button
            type="button"
            onClick={onOpenHelp}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[11.5px] font-semibold text-[#5c6b85] transition-colors hover:bg-surface-3 hover:text-ink focus-ring"
          >
            <LifeBuoy className="size-3.5" aria-hidden="true" />
            Help
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[11.5px] font-semibold text-[#5c6b85] transition-colors hover:bg-surface-3 hover:text-ink focus-ring"
          >
            <Settings2 className="size-3.5" aria-hidden="true" />
            Settings
          </button>
        </div>

        {connected && address && (
          <div className="flex items-center gap-2 rounded-lg border border-line px-2.5 py-2">
            <WalletIdenticon address={address} size={24} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-mono text-[10.5px] font-medium text-ink">
                {shortAddress(address, 5)}
              </span>
              <span className="block text-[9.5px] text-muted">Self-custodied</span>
            </span>
            <Tooltip label="Wallet settings">
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={onOpenSettings}
                aria-label="Wallet settings"
              >
                <Settings2 className="size-3.5" aria-hidden="true" />
              </Button>
            </Tooltip>
          </div>
        )}
      </div>
    </div>
  );
}

export { WalletIdenticon };
