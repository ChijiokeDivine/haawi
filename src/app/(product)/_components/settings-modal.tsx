"use client";

import { useState } from "react";
import {
  Eye,
  EyeOff,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Wallet,
} from "lucide-react";
import {
  CHAIN_ID,
  EXPLORER_URL,
  NATIVE_SYMBOL,
  RPC_URL,
  TUSD8_ADDRESS,
} from "../_lib/wallet";
import { shortAddress } from "../_lib/format";
import { useApp } from "./app-provider";
import { useToast } from "./toast-provider";
import { useWallet } from "./wallet-provider";
import {
  AddressChip,
  Badge,
  Button,
  Modal,
  Switch,
} from "./ui";

export function SettingsModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const {
    hideBalances,
    setHideBalances,
    config,
    contractsReady,
  } = useApp();
  const {
    address,
    connected,
    connect,
    disconnect,
    correctChain,
    switchNetwork,
    connecting,
  } = useWallet();
  const { toast } = useToast();
  const [confirmReset, setConfirmReset] = useState(false);

  const reset = () => {
    try {
      window.localStorage.removeItem("haawi:hide-balances");
      window.localStorage.removeItem("haawi:selected-fund");
      window.localStorage.removeItem("haawi:wallet-disconnected");
    } catch {
      // Ignore storage errors.
    }
    toast({ title: "Local preferences cleared", tone: "success" });
    window.location.reload();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Settings"
      description="Preferences and network."
      size="lg"
    >
      <div className="space-y-6">
        <section>
          <h3 className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#94a1b8]">
            Display
          </h3>
          <div className="mt-3 space-y-1 rounded-xl border border-line">
            <div className="flex items-center gap-3 border-b border-line px-4 py-3.5">
              <span className="flex size-8 items-center justify-center rounded-lg bg-surface-3 text-[#5c6b85]">
                {hideBalances ? (
                  <EyeOff className="size-4" aria-hidden="true" />
                ) : (
                  <Eye className="size-4" aria-hidden="true" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <Switch
                  checked={hideBalances}
                  onChange={setHideBalances}
                  label="Hide balances"
                />
              </div>
            </div>
          </div>
        </section>

        <section>
          <h3 className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#94a1b8]">
            Wallet
          </h3>
          <div className="mt-3 rounded-xl border border-line p-4">
            {connected && address ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[12px] font-semibold text-ink">Connected account</p>
                    <p className="mt-0.5 font-mono text-[11px] text-muted">
                      {shortAddress(address, 8)}
                    </p>
                  </div>
                  <Badge tone={correctChain ? "green" : "amber"} dot>
                    {correctChain ? "Aevum" : "Wrong chain"}
                  </Badge>
                </div>
                {!correctChain && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={async () => {
                      const ok = await switchNetwork();
                      if (!ok) {
                        toast({ title: "Could not switch network", tone: "error" });
                      }
                    }}
                  >
                    <RefreshCw className="size-3.5" aria-hidden="true" />
                    Switch to QDay Aevum
                  </Button>
                )}
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    disconnect();
                    toast({ title: "Wallet disconnected", tone: "info" });
                  }}
                >
                  <LogOut className="size-3.5" aria-hidden="true" />
                  Disconnect wallet
                </Button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[12px] font-semibold text-ink">No wallet connected</p>
                  <p className="mt-0.5 text-[11.5px] text-muted">
                    Connect an injected wallet to open a fund and sign grants.
                  </p>
                </div>
                <Button
                  size="sm"
                  loading={connecting}
                  onClick={async () => {
                    const ok = await connect();
                    if (ok) toast({ title: "Wallet connected", tone: "success" });
                  }}
                >
                  <Wallet className="size-3.5" aria-hidden="true" />
                  Connect wallet
                </Button>
              </div>
            )}
          </div>
        </section>

        <section>
          <h3 className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#94a1b8]">
            Network
          </h3>
          <div className="mt-3 divide-y divide-line rounded-xl border border-line px-4">
            <div className="flex items-center justify-between py-2.5">
              <span className="text-[12px] text-muted">Network</span>
              <span className="text-[12.5px] font-semibold text-ink">
                {config?.chain.name ?? "QDay Aevum"}
              </span>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <span className="text-[12px] text-muted">Chain ID</span>
              <span className="tabular text-[12.5px] font-semibold text-ink">
                {config?.chain.id ?? CHAIN_ID}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 py-2.5">
              <span className="text-[12px] text-muted">RPC</span>
              <a
                href={config?.chain.rpcUrl ?? RPC_URL}
                target="_blank"
                rel="noreferrer"
                className="truncate font-mono text-[11px] text-[#2a5ce6] hover:underline"
              >
                {(config?.chain.rpcUrl ?? RPC_URL).replace("https://", "")}
              </a>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <span className="text-[12px] text-muted">tUSD8 token</span>
              <AddressChip
                address={config?.contracts.tusd8 ?? TUSD8_ADDRESS}
                explorerUrl={`${EXPLORER_URL}/address/${
                  config?.contracts.tusd8 ?? TUSD8_ADDRESS
                }`}
              />
            </div>
            <div className="flex items-center justify-between py-2.5">
              <span className="text-[12px] text-muted">Gas token</span>
              <span className="text-[12.5px] font-semibold text-ink">
                {config?.chain.nativeSymbol ?? NATIVE_SYMBOL}
              </span>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <span className="text-[12px] text-muted">Contracts</span>
              <Badge tone={contractsReady ? "green" : "amber"} dot>
                {contractsReady ? "Deployed" : "Not deployed"}
              </Badge>
            </div>
          </div>
        </section>

        <section>
          <h3 className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#94a1b8]">
            Local data
          </h3>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line p-4">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 size-4 text-emerald-600" aria-hidden="true" />
              <div>
                <p className="text-[12px] font-semibold text-ink">This browser only</p>
              </div>
            </div>
            {confirmReset ? (
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" onClick={() => setConfirmReset(false)}>
                  Cancel
                </Button>
                <Button variant="danger" size="sm" onClick={reset}>
                  Clear and reload
                </Button>
              </div>
            ) : (
              <Button variant="secondary" size="sm" onClick={() => setConfirmReset(true)}>
                <Trash2 className="size-3.5" aria-hidden="true" />
                Clear preferences
              </Button>
            )}
          </div>
        </section>
      </div>
    </Modal>
  );
}
