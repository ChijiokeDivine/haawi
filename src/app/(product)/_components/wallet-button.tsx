"use client";

import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  ChevronDown,
  Copy,
  LogOut,
  RefreshCw,
  TriangleAlert,
  Wallet,
} from "lucide-react";
import { formatEther, type Address } from "viem";
import { cn, shortAddress } from "../_lib/format";
import { useClickOutside } from "../_lib/hooks";
import {
  CHAIN_ID,
  NATIVE_SYMBOL,
  TUSD8_ADDRESS,
  addressUrl,
  readClient,
  readTusd8Balance,
} from "../_lib/wallet";
import { useToast } from "./toast-provider";
import { useWallet } from "./wallet-provider";
import { Button, CopyButton } from "./ui";

export function WalletButton({ className }: { className?: string }) {
  const {
    address,
    connected,
    connecting,
    connect,
    disconnect,
    correctChain,
    switchNetwork,
  } = useWallet();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [native, setNative] = useState<string | null>(null);
  const [tusd8, setTusd8] = useState<string | null>(null);
  const [loadingBalances, setLoadingBalances] = useState(false);
  const ref = useClickOutside<HTMLDivElement>(() => setOpen(false), open);

  useEffect(() => {
    if (!open || !address) return;
    let alive = true;
    const load = async () => {
      setLoadingBalances(true);
      try {
        const [nativeValue, tokenValue] = await Promise.all([
          readClient.getBalance({ address: address as Address }),
          readTusd8Balance(address as Address).catch(() => 0n),
        ]);
        if (!alive) return;
        setNative(formatEther(nativeValue));
        setTusd8(tokenValue.toString());
      } catch {
        if (alive) {
          setNative(null);
          setTusd8(null);
        }
      } finally {
        if (alive) setLoadingBalances(false);
      }
    };
    void load();
    return () => {
      alive = false;
    };
  }, [open, address]);

  const handleConnect = async () => {
    const ok = await connect();
    if (!ok) {
      toast({
        title: "Could not connect wallet",
        description:
          "Approve the request in your wallet, or install MetaMask if no wallet is available.",
        tone: "error",
      });
    } else {
      toast({ title: "Wallet connected", tone: "success" });
    }
  };

  const handleSwitch = async () => {
    const ok = await switchNetwork();
    if (!ok) {
      toast({
        title: "Network switch failed",
        description: "Switch to QDay Aevum in your wallet, then try again.",
        tone: "error",
      });
    }
  };

  if (!connected || !address) {
    return (
      <Button
        onClick={handleConnect}
        loading={connecting}
        size="sm"
        aria-label="Connect wallet"
        className={cn("h-9 rounded-full px-3 sm:px-3.5", className)}
      >
        <Wallet className="size-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">Connect wallet</span>
      </Button>
    );
  }

  const tusd8Formatted = tusd8
    ? (Number(tusd8) / 1_000_000).toLocaleString("en-US", {
        maximumFractionDigits: 2,
      })
    : null;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="menu"
        className={cn(
          "flex h-9 items-center gap-2 rounded-full border border-line bg-white pl-1.5 pr-2.5 text-[12px] font-semibold text-ink shadow-[0_1px_2px_rgba(11,30,63,0.05)] transition-colors hover:border-[#cfd8ea] hover:bg-surface-3 focus-ring",
          className
        )}
      >
        <span
          className="flex size-6 items-center justify-center rounded-full bg-[#2a5ce6] text-[9px] font-bold text-white"
          aria-hidden="true"
        >
          {address.slice(2, 4).toUpperCase()}
        </span>
        <span className="hidden font-mono text-[11.5px] sm:inline">
          {shortAddress(address, 4)}
        </span>
        <span
          className={cn(
            "size-1.5 rounded-full",
            correctChain ? "bg-emerald-500" : "bg-amber-400"
          )}
          title={correctChain ? "On QDay Aevum" : "Wrong network"}
        />
        <ChevronDown
          className={cn("size-3 text-muted transition-transform", open && "rotate-180")}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-[calc(100%+8px)] z-[70] w-[318px] overflow-hidden rounded-lg border border-line bg-white shadow-[0_24px_60px_-20px_rgba(11,30,63,0.4)] animate-scale-in"
        >
          <div className="border-b border-line px-4 py-3.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#94a1b8] font-heading">
                Connected wallet
              </span>
              <span
                className={cn(
                  "inline-flex items-center gap-1 text-[10.5px] font-semibold",
                  correctChain ? "text-emerald-700" : "text-amber-700"
                )}
              >
                <span
                  className={cn(
                    "size-1.5 rounded-full",
                    correctChain ? "bg-emerald-500" : "bg-amber-500"
                  )}
                />
                {correctChain ? "Aevum" : "Wrong chain"}
              </span>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <span className="min-w-0 flex-1 truncate font-mono text-[12px] text-ink">
                {address}
              </span>
              <CopyButton value={address} label="Copy wallet address" />
            </div>
          </div>

          {!correctChain && (
            <div className="border-b border-amber-200 bg-amber-50 px-4 py-3">
              <p className="flex items-start gap-2 text-[11.5px] leading-5 text-amber-800">
                <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                Your wallet is on another network. Switch to {CHAIN_ID} to sign grants.
              </p>
              <Button
                variant="secondary"
                size="sm"
                className="mt-2 w-full border-amber-300 bg-white text-amber-800 hover:bg-amber-100"
                onClick={handleSwitch}
              >
                <RefreshCw className="size-3.5" aria-hidden="true" />
                Switch to QDay Aevum
              </Button>
            </div>
          )}

          <div className="divide-y divide-line">
            <div className="flex items-center justify-between px-4 py-2.5">
              <span className="text-[11.5px] text-muted">Gas balance</span>
              <span className="tabular text-[12px] font-semibold text-ink">
                {loadingBalances ? "…" : native ? Number(native).toFixed(4) : "—"}{" "}
                <span className="text-[10px] font-medium text-muted">{NATIVE_SYMBOL}</span>
              </span>
            </div>
            <div className="flex items-center justify-between px-4 py-2.5">
              <span className="text-[11.5px] text-muted">Wallet balance</span>
              <span className="tabular text-[12px] font-semibold text-ink">
                {loadingBalances ? "…" : tusd8Formatted ?? "—"}{" "}
                <span className="text-[10px] font-medium text-muted">tUSD8</span>
              </span>
            </div>
          </div>

          <div className="border-t border-line p-1.5">
            <a
              href={addressUrl(address) ?? "#"}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[12px] text-ink-soft transition-colors hover:bg-surface-3 hover:text-ink"
            >
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
              View on Aevum explorer
            </a>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(address);
                toast({ title: "Address copied", tone: "success" });
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[12px] text-ink-soft transition-colors hover:bg-surface-3 hover:text-ink"
            >
              <Copy className="size-3.5" aria-hidden="true" />
              Copy address
            </button>
            <button
              type="button"
              onClick={() => {
                disconnect();
                setOpen(false);
                toast({ title: "Wallet disconnected", tone: "info" });
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[12px] text-rose-600 transition-colors hover:bg-rose-50"
            >
              <LogOut className="size-3.5" aria-hidden="true" />
              Disconnect
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export { TUSD8_ADDRESS };
