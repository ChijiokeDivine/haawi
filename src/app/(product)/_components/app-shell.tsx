"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Eye,
  EyeOff,
  HandCoins,
  Landmark,
  LayoutDashboard,
  Menu,
  Search,
  Users,
  X,
} from "lucide-react";
import { cn } from "../_lib/format";
import { useApp } from "./app-provider";
import { CommandPalette } from "./command-palette";
import { HelpModal } from "./help-modal";
import { LogoMark } from "./logo";
import { NotificationBell } from "./notification-bell";
import { SettingsModal } from "./settings-modal";
import { Sidebar } from "./sidebar";
import { useToast } from "./toast-provider";
import { Kbd } from "./ui";
import { WalletButton } from "./wallet-button";

const PAGE_TITLES: Record<string, string> = {
  "/dashboard": "Overview",
  "/fund": "Giving fund",
  "/grants": "Grants",
  "/nonprofits": "Nonprofits",
  "/activity": "Activity",
  "/developers": "Developers",
};

const BOTTOM_NAV = [
  { href: "/dashboard", label: "Home", icon: LayoutDashboard },
  { href: "/fund", label: "Fund", icon: Landmark },
  { href: "/grants", label: "Grants", icon: HandCoins },
  { href: "/nonprofits", label: "Causes", icon: Users },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { hideBalances, setHideBalances } = useApp();
  const { toast } = useToast();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const title = PAGE_TITLES[pathname] ?? "Haawi";

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  return (
    <div className="app-canvas min-h-screen text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[200] focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:text-[12px] focus:font-semibold focus:text-ink focus:shadow-lg"
      >
        Skip to content
      </a>

      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[268px] border-r border-line lg:block">
        <Sidebar
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenHelp={() => setHelpOpen(true)}
        />
      </aside>

      <div className="lg:pl-[268px]">
        <header className="sticky top-0 z-30 border-b border-line bg-white/85 backdrop-blur-xl">
          <div className="flex h-[60px] items-center gap-3 px-4 sm:px-6 lg:h-[68px] lg:px-8">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="flex size-9 items-center justify-center rounded-lg text-[#5c6b85] transition-colors hover:bg-surface-2 hover:text-ink focus-ring lg:hidden hidden"
            >
              <Menu className="size-5" aria-hidden="true" />
            </button>

            <Link href="/dashboard" className="flex items-center gap-2 lg:hidden">
              <LogoMark className="size-7" />
            </Link>

            <div className="hidden min-w-0 items-center gap-2.5 lg:flex">
              <span className="text-[11px] font-semibold text-[#94a1b8]">Workspace</span>
              <span className="text-[#c3ccde]">/</span>
              <h1 className="truncate text-[13px] font-semibold text-ink">{title}</h1>
            </div>

            <h1 className="min-w-0 flex-1 truncate text-[13px] font-semibold text-ink lg:hidden">
              {title}
            </h1>

            <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setCommandOpen(true)}
                className="hidden h-9 items-center gap-2 rounded-full border border-line bg-surface-3/80 pl-3 pr-2 text-[12px] text-muted transition-colors hover:border-[#cfd8ea] hover:bg-white focus-ring md:flex md:w-[230px] xl:w-[270px]"
              >
                <Search className="size-3.5 shrink-0" aria-hidden="true" />
                <span className="flex-1 text-left">Search or jump to…</span>
               
              </button>

              <button
                type="button"
                onClick={() => setCommandOpen(true)}
                aria-label="Search"
                className="flex size-9 items-center justify-center rounded-full border border-line bg-white text-[#5c6b85] transition-colors hover:bg-surface-3 hover:text-ink focus-ring md:hidden"
              >
                <Search className="size-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setHideBalances(!hideBalances);
                  toast({
                    title: hideBalances ? "Balances visible" : "Balances hidden",
                    tone: "info",
                    duration: 2400,
                  });
                }}
                aria-label={hideBalances ? "Show balances" : "Hide balances"}
                className="hidden size-9 items-center justify-center rounded-full border border-line bg-white text-[#5c6b85] transition-colors hover:bg-surface-3 hover:text-ink focus-ring sm:flex"
              >
                {hideBalances ? (
                  <EyeOff className="size-4" aria-hidden="true" />
                ) : (
                  <Eye className="size-4" aria-hidden="true" />
                )}
              </button>

              <span className="hidden xl:block" />
              <NotificationBell />
              <WalletButton />
            </div>
          </div>
        </header>

        <main
          id="main-content"
          className="mx-auto w-full max-w-[1400px] px-4 pb-28 pt-6 sm:px-6 lg:px-8 lg:pb-14 lg:pt-8"
        >
          {children}
        </main>
      </div>

      {mobileOpen && (
        <div className="fixed inset-0 z-[80] lg:hidden">
          <div
            className="absolute inset-0 bg-[#06122b]/45 backdrop-blur-[2px] animate-fade-in"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="absolute inset-y-0 left-0 w-[290px] max-w-[86vw] border-r border-line bg-white shadow-[20px_0_60px_-30px_rgba(6,18,43,0.45)] animate-slide-in-right">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation"
              className="absolute right-3 top-4 z-10 rounded-lg p-1.5 text-muted transition-colors hover:bg-surface-2 hover:text-ink focus-ring"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
            <Sidebar
              reserveClose
              onOpenSettings={() => {
                setMobileOpen(false);
                setSettingsOpen(true);
              }}
              onOpenHelp={() => {
                setMobileOpen(false);
                setHelpOpen(true);
              }}
              onNavigate={() => setMobileOpen(false)}
            />
          </div>
        </div>
      )}

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden">
        <div className="grid grid-cols-5">
          {BOTTOM_NAV.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center gap-1 py-2.5 text-[9.5px] font-semibold transition-colors",
                  active ? "text-[#2a5ce6]" : "text-[#8b99b0]"
                )}
              >
                <item.icon className="size-[18px]" aria-hidden="true" />
                {item.label}
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="flex flex-col items-center gap-1 py-2.5 text-[9.5px] font-semibold text-[#8b99b0] transition-colors hover:text-ink"
          >
            <Menu className="size-[18px]" aria-hidden="true" />
            More
          </button>
        </div>
      </nav>

      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenHelp={() => setHelpOpen(true)}
      />
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  );
}

export { Activity };
