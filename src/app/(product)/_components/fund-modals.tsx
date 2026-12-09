"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  CheckCircle2,
  CircleAlert,
  ExternalLink,
  Landmark,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";
import { parseEventLogs } from "viem";
import { fundFactoryAbi } from "@/lib/abis";
import { api, ApiError } from "../_lib/api";
import type { FundDto } from "../_lib/types";
import {
  EXPLORER_URL,
  formatRawAmount,
  readAllowance,
  readFundBalance,
  readTusd8Balance,
  txUrl,
  waitForTx,
} from "../_lib/wallet";
import { cn, formatToken, shortAddress } from "../_lib/format";
import { useApp } from "./app-provider";
import { useFund } from "./fund-provider";
import { useToast } from "./toast-provider";
import { useWallet } from "./wallet-provider";
import {
  Button,
  Field,
  Input,
  Modal,
} from "./ui";

function rawInput(value: bigint): string {
  const divisor = 1_000_000n;
  const whole = value / divisor;
  const fraction = (value % divisor).toString().padStart(6, "0").replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : `${whole}`;
}

/* -------------------------------------------------------------------------- */
/* Create fund                                                                */
/* -------------------------------------------------------------------------- */

export function CreateFundModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { address, connected, correctChain, connect, switchNetwork, submitTransaction } =
    useWallet();
  const { contractsReady, config } = useApp();
  const { addFund } = useFund();
  const { toast } = useToast();

  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [phase, setPhase] = useState<string | null>(null);
  const [created, setCreated] = useState<FundDto | null>(null);

  useEffect(() => {
    if (!open) return;
    setStep(0);
    setName("");
    setBusy(false);
    setError(null);
    setPhase(null);
    setCreated(null);
  }, [open]);

  const nameError =
    name.trim().length === 0
      ? "Give your fund a name."
      : name.trim().length > 80
        ? "Keep the name under 80 characters."
        : null;

  const submit = async () => {
    if (nameError) return;
    if (!connected) {
      const ok = await connect();
      if (!ok) return;
    }
    if (!address) return;
    if (!contractsReady) {
      setError(
        "The fund factory is not deployed on this environment yet. Set QDAY_FUND_FACTORY_ADDRESS, deploy the contracts, then try again."
      );
      return;
    }

    setBusy(true);
    setError(null);
    try {
      setPhase("Encoding the createFund transaction…");
      const intent = await api.fundIntent(address, name.trim());

      setPhase("Confirm the fund deployment in your wallet…");
      const hash = await submitTransaction(intent.tx);

      setPhase("Waiting for the fund deployment to confirm…");
      const receipt = await waitForTx(hash);

      const events = parseEventLogs({
        abi: fundFactoryAbi,
        logs: receipt.logs,
        eventName: "FundCreated",
        strict: false,
      });
      const match = events.find(
        (event) => event.args.advisor?.toLowerCase() === address.toLowerCase()
      );
      const fundAddress =
        match?.args.fund ??
        events[0]?.args.fund ??
        null;

      if (!fundAddress) {
        setPhase(null);
        setBusy(false);
        setCreated({
          address: "",
          advisor: address,
          name: name.trim(),
          balance: "0",
          totalDeposited: "0",
          totalGranted: "0",
          grantCount: 0,
          explorerUrl: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
        toast({
          title: "Fund deployed",
          description: "The indexer will attach the address shortly.",
          tone: "success",
          action: { label: "View transaction", onClick: () => window.open(txUrl(hash) ?? "#", "_blank") },
        });
        return;
      }

      const fund: FundDto = {
        address: fundAddress,
        advisor: address,
        name: name.trim(),
        balance: "0",
        totalDeposited: "0",
        totalGranted: "0",
        grantCount: 0,
        explorerUrl: `${EXPLORER_URL}/address/${fundAddress}`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      addFund(fund);
      setCreated(fund);
      setPhase(null);
      setBusy(false);
      toast({
        title: "Giving fund created",
        description: `${name.trim()} is ready for its first deposit.`,
        tone: "success",
        action: { label: "View on explorer", onClick: () => window.open(fund.explorerUrl ?? "#", "_blank") },
      });
    } catch (caught) {
      setBusy(false);
      setPhase(null);
      setError(
        caught instanceof ApiError || caught instanceof Error
          ? caught.message
          : "The fund could not be created."
      );
    }
  };

  const factory = config?.contracts.fundFactory;

  return (
    <Modal
      open={open}
      onClose={() => {
        if (busy) return;
        onClose();
      }}
      title={created ? "Your fund is live" : "Open a giving fund"}
      description={
        created
          ? "A personal contract that only your wallet can advise."
          : "One contract per giving plan. You can open more later."
      }
      size="md"
      footer={
        created ? (
          <Button size="md" onClick={onClose}>
            Go to my fund
          </Button>
        ) : (
          <>
            <Button
              variant="secondary"
              size="md"
              onClick={onClose}
              disabled={busy}
            >
              Cancel
            </Button>
            {step === 0 ? (
              <Button
                size="md"
                onClick={() => setStep(1)}
                disabled={Boolean(nameError)}
              >
                Review
              </Button>
            ) : (
              <Button
                size="md"
                onClick={() => void submit()}
                loading={busy}
                disabled={!correctChain || !contractsReady}
              >
                <Landmark className="size-3.5" aria-hidden="true" />
                {busy ? "Deploying…" : "Deploy fund"}
              </Button>
            )}
          </>
        )
      }
    >
      {created ? (
        <div className="py-2 text-center">
          <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-emerald-50 ring-8 ring-emerald-50/70">
            <CheckCircle2 className="size-7 text-emerald-600" aria-hidden="true" />
          </div>
          <h3 className="mt-4 text-[17px] font-semibold text-ink">{created.name}</h3>
          <p className="mt-1 text-[12px] text-muted">
            Fund contract deployed. Deposit tUSD8 to make your first grant.
          </p>
          {created.address && (
            <p className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface-3 px-2.5 py-1.5 font-mono text-[10.5px] text-ink-soft">
              {shortAddress(created.address, 8)}
              <a
                href={created.explorerUrl ?? "#"}
                target="_blank"
                rel="noreferrer"
                className="text-[#2a5ce6] hover:underline"
              >
                <ExternalLink className="size-3" aria-hidden="true" />
              </a>
            </p>
          )}
          <div className="mt-4 text-left">
          </div>
        </div>
      ) : step === 0 ? (
        <div className="space-y-4">
          <Field
            label="Fund name"
            htmlFor="fund-name"
            required
            hint="Only you see this name. It is not stored onchain."
            error={name.trim() ? nameError : undefined}
          >
            <Input
              id="fund-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Ada's Giving Fund"
              maxLength={80}
              autoFocus
            />
          </Field>
          <div className="rounded-lg border border-line bg-surface-3/60 p-3.5">
            <p className="flex items-start gap-2 text-[11px] leading-5 text-ink-soft">
              <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
              The fund is a contract, not an account. There is no owner, no pause switch, and
              no upgrade key. Even Haawi cannot withdraw from it.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-lg border border-line p-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#94a1b8]">
              New giving fund
            </p>
            <p className="mt-1 text-[16px] font-semibold text-ink">{name.trim()}</p>
            <div className="mt-3 space-y-1 border-t border-line pt-2 text-[11.5px]">
              <div className="flex items-center justify-between py-1">
                <span className="text-muted">Advisor</span>
                <span className="font-mono text-[10.5px] text-ink">
                  {address ? shortAddress(address, 6) : "Connect wallet"}
                </span>
              </div>
              <div className="flex items-center justify-between py-1">
                <span className="text-muted">Factory</span>
                <span className="font-mono text-[10.5px] text-ink">
                  {factory ? shortAddress(factory, 6) : "Not deployed"}
                </span>
              </div>
              <div className="flex items-center justify-between py-1">
                <span className="text-muted">Network</span>
                <span className="text-[11.5px] font-medium text-ink">QDay Aevum · 44005</span>
              </div>
            </div>
          </div>

          {!contractsReady && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3">
              <Sparkles className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
              <p className="text-[11px] leading-5 text-amber-800">
                <span className="font-semibold">Factory not configured.</span> This environment
                has no deployed fund factory, so deployment is disabled. Set
                <code className="mx-1 rounded bg-amber-100 px-1 font-mono text-[10px]">
                  QDAY_FUND_FACTORY_ADDRESS
                </code>
                to enable it.
              </p>
            </div>
          )}

          {!connected && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-line px-3.5 py-3">
              <p className="text-[11.5px] text-muted">Connect the advisor wallet to deploy.</p>
              <Button size="sm" onClick={() => void connect()}>
                <Wallet className="size-3.5" aria-hidden="true" />
                Connect
              </Button>
            </div>
          )}

          {connected && !correctChain && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-3">
              <p className="text-[11.5px] text-rose-700">Switch to QDay Aevum first.</p>
              <Button
                variant="secondary"
                size="sm"
                onClick={async () => {
                  const ok = await switchNetwork();
                  if (!ok) toast({ title: "Could not switch network", tone: "error" });
                }}
              >
                <RefreshCw className="size-3.5" aria-hidden="true" />
                Switch
              </Button>
            </div>
          )}

          {phase && (
            <p className="flex items-center gap-2 rounded-lg border border-[#cddaff] bg-[#f4f7ff] px-3.5 py-3 text-[11.5px] font-medium text-[#2a5ce6]">
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              {phase}
            </p>
          )}

          {error && (
            <p className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-3 text-[11.5px] leading-5 text-rose-700">
              <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              {error}
            </p>
          )}
        </div>
      )}
    </Modal>
  );
}

/* -------------------------------------------------------------------------- */
/* Deposit                                                                    */
/* -------------------------------------------------------------------------- */

type DepositStage = "idle" | "approving" | "depositing" | "done";

export function DepositModal({
  open,
  onClose,
  fund,
}: {
  open: boolean;
  onClose: () => void;
  fund: FundDto | null;
}) {
  const { address, connected, correctChain, connect, submitTransaction } = useWallet();
  const { contractsReady } = useApp();
  const { refresh } = useFund();
  const { toast } = useToast();
  const [amount, setAmount] = useState("");
  const [walletBalance, setWalletBalance] = useState<bigint | null>(null);
  const [allowance, setAllowance] = useState<bigint | null>(null);
  const [loading, setLoading] = useState(false);
  const [stage, setStage] = useState<DepositStage>("idle");
  const [error, setError] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [newBalance, setNewBalance] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setAmount("");
    setStage("idle");
    setError(null);
    setTxHash(null);
    setNewBalance(null);
  }, [open]);

  useEffect(() => {
    if (!open || !address || !fund) return;
    let alive = true;
    const load = async () => {
      setLoading(true);
      try {
        const [wallet, approved] = await Promise.all([
          readTusd8Balance(address).catch(() => 0n),
          readAllowance(address, fund.address as `0x${string}`).catch(() => 0n),
        ]);
        if (!alive) return;
        setWalletBalance(wallet);
        setAllowance(approved);
      } finally {
        if (alive) setLoading(false);
      }
    };
    void load();
    return () => {
      alive = false;
    };
  }, [open, address, fund]);

  const amountError = useMemo(() => {
    if (!amount) return null;
    if (!/^\d+(\.\d{1,6})?$/.test(amount)) {
      return "Use a positive number with at most 6 decimals.";
    }
    const parsed = Number(amount);
    if (parsed <= 0) return "Amount must be greater than zero.";
    if (walletBalance !== null && parsed > Number(rawInput(walletBalance))) {
      return "This is more than your wallet holds.";
    }
    return null;
  }, [amount, walletBalance]);

  const amountRaw = useMemo(() => {
    if (!amount || amountError || !/^\d+(\.\d{1,6})?$/.test(amount)) return 0n;
    const [whole, fraction = ""] = amount.split(".");
    return BigInt(whole || "0") * 1_000_000n + BigInt(fraction.padEnd(6, "0"));
  }, [amount, amountError]);

  const needsApproval = allowance === null || allowance < amountRaw;
  const busy = stage === "approving" || stage === "depositing";

  const submit = async () => {
    if (!fund || !address || !amount || amountError) return;
    if (!connected) {
      const ok = await connect();
      if (!ok) return;
    }
    if (!contractsReady) {
      setError("Contracts are not deployed on this environment.");
      return;
    }
    setError(null);
    setTxHash(null);
    try {
      const intent = await api.depositIntent(fund.address, address, amount);
      const depositTx = intent.transactions[1];

      if (needsApproval) {
        setStage("approving");
        const approvalHash = await submitTransaction(intent.transactions[0]);
        await waitForTx(approvalHash);
      }

      setStage("depositing");
      const hash = await submitTransaction(depositTx);
      setTxHash(hash);
      await waitForTx(hash);

      const balance = await readFundBalance(fund.address as `0x${string}`).catch(
        () => null
      );
      if (balance !== null) setNewBalance(formatRawAmount(balance));
      setStage("done");
      refresh();
      toast({
        title: "Deposit confirmed",
        description: `${amount} tUSD8 added to ${fund.name}.`,
        tone: "success",
        action: { label: "View transaction", onClick: () => window.open(txUrl(hash) ?? "#", "_blank") },
      });
    } catch (caught) {
      setStage("idle");
      setError(
        caught instanceof Error ? caught.message : "The deposit did not complete."
      );
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        if (busy) return;
        onClose();
      }}
      title={stage === "done" ? "Deposit confirmed" : "Deposit tUSD8"}
      description={
        stage === "done"
          ? "The fund balance is updated onchain."
          : "Approve the token, then move it into your own fund contract."
      }
      size="md"
      footer={
        stage === "done" ? (
          <Button size="md" onClick={onClose}>
            Done
          </Button>
        ) : (
          <>
            <Button variant="secondary" size="md" onClick={onClose} disabled={busy}>
              Cancel
            </Button>
            <Button
              size="md"
              onClick={() => void submit()}
              loading={busy}
              disabled={
                !amount || Boolean(amountError) || !correctChain || !contractsReady
              }
            >
              <ArrowDownToLine className="size-3.5" aria-hidden="true" />
              {needsApproval ? "Approve & deposit" : "Deposit"}
            </Button>
          </>
        )
      }
    >
      {stage === "done" ? (
        <div className="py-2 text-center">
          <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-emerald-50 ring-8 ring-emerald-50/70">
            <CheckCircle2 className="size-7 text-emerald-600" aria-hidden="true" />
          </div>
          <p className="mt-4 tabular text-[26px] font-semibold text-ink">
            +{amount} <span className="text-[13px] font-semibold text-muted">tUSD8</span>
          </p>
          <p className="mt-1 text-[12px] text-muted">
            {newBalance
              ? `New fund balance: ${formatToken(newBalance)} tUSD8`
              : "The indexer will show the new balance shortly."}
          </p>
          {txHash && (
            <a
              href={txUrl(txHash) ?? "#"}
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[#2a5ce6] hover:underline"
            >
              View transaction
              <ExternalLink className="size-3" aria-hidden="true" />
            </a>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-lg border border-line bg-surface-3/60 p-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#94a1b8]">
                Wallet
              </p>
              <p className="mt-1 tabular text-[14px] font-semibold text-ink">
                {loading ? "…" : walletBalance !== null ? formatRawAmount(walletBalance) : "—"}
                <span className="ml-1 text-[9.5px] font-medium text-muted">tUSD8</span>
              </p>
            </div>
            <div className="rounded-lg border border-line bg-surface-3/60 p-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#94a1b8]">
                Fund balance
              </p>
              <p className="mt-1 tabular text-[14px] font-semibold text-ink">
                {formatToken(fund?.balance)}
                <span className="ml-1 text-[9.5px] font-medium text-muted">tUSD8</span>
              </p>
            </div>
          </div>

          <Field
            label="Amount to deposit"
            htmlFor="deposit-amount"
            required
            error={amountError}
            hint="Deposits are held by your fund contract, not by Haawi."
          >
            <Input
              id="deposit-amount"
              inputMode="decimal"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="0.00"
              className="h-12 text-[19px] font-semibold tabular"
              trailing={
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setAmount(walletBalance ? rawInput(walletBalance) : "")}
                    className="rounded-md bg-surface-2 px-2 py-1 text-[10px] font-bold uppercase tracking-[0.06em] text-ink-soft hover:bg-[#e6ebf3]"
                  >
                    Max
                  </button>
                  <span className="pr-1 text-[11px] font-semibold text-muted">tUSD8</span>
                </div>
              }
            />
          </Field>

          <div className="space-y-2 rounded-lg border border-line p-3.5">
            <div className="flex items-center gap-2 text-[11.5px]">
              <span
                className={cn(
                  "flex size-5 items-center justify-center rounded-full text-[9px] font-bold",
                  needsApproval ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"
                )}
              >
                {needsApproval ? "1" : <CheckCircle2 className="size-3" aria-hidden="true" />}
              </span>
              <span className="flex-1 text-ink-soft">
                {needsApproval ? "Approve tUSD8 for this fund" : "tUSD8 already approved"}
              </span>
              {stage === "approving" && (
                <span className="text-[10.5px] font-semibold text-[#2a5ce6]">Approving…</span>
              )}
            </div>
            <div className="flex items-center gap-2 text-[11.5px]">
              <span
                className={cn(
                  "flex size-5 items-center justify-center rounded-full text-[9px] font-bold",
                  stage === "depositing"
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-surface-2 text-[#94a1b8]"
                )}
              >
                2
              </span>
              <span className="flex-1 text-ink-soft">Deposit into the fund</span>
              {stage === "depositing" && (
                <span className="text-[10.5px] font-semibold text-[#2a5ce6]">Depositing…</span>
              )}
            </div>
          </div>

          {walletBalance !== null && walletBalance === 0n && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3 text-[11px] leading-5 text-amber-800">
              Your wallet has no tUSD8. Claim test tokens from the{" "}
              <a
                href="https://faucet.qday.info"
                target="_blank"
                rel="noreferrer"
                className="font-semibold underline"
              >
                Aevum faucet
              </a>
              .
            </p>
          )}

          {!connected && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-line px-3.5 py-3">
              <p className="text-[11.5px] text-muted">Connect the advisor wallet to deposit.</p>
              <Button size="sm" onClick={() => void connect()}>
                <Wallet className="size-3.5" aria-hidden="true" />
                Connect
              </Button>
            </div>
          )}

          {error && (
            <p className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-3 text-[11.5px] leading-5 text-rose-700">
              <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              {error}
            </p>
          )}
        </div>
      )}
    </Modal>
  );
}

/* -------------------------------------------------------------------------- */
/* Withdraw                                                                   */
/* -------------------------------------------------------------------------- */

export function WithdrawModal({
  open,
  onClose,
  fund,
}: {
  open: boolean;
  onClose: () => void;
  fund: FundDto | null;
}) {
  const { address, connected, correctChain, connect, submitTransaction } = useWallet();
  const { contractsReady } = useApp();
  const { refresh } = useFund();
  const { toast } = useToast();
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setAmount("");
    setBusy(false);
    setError(null);
    setTxHash(null);
  }, [open]);

  const available = Number(fund?.balance ?? 0);
  const amountError = useMemo(() => {
    if (!amount) return null;
    if (!/^\d+(\.\d{1,6})?$/.test(amount)) {
      return "Use a positive number with at most 6 decimals.";
    }
    const parsed = Number(amount);
    if (parsed <= 0) return "Amount must be greater than zero.";
    if (parsed > available) return "This is more than the fund balance.";
    return null;
  }, [amount, available]);

  const submit = async () => {
    if (!fund || !amount || amountError) return;
    if (!connected || !address) {
      const ok = await connect();
      if (!ok) return;
    }
    if (!contractsReady) {
      setError("Contracts are not deployed on this environment.");
      return;
    }
    if (address && fund.advisor.toLowerCase() !== address.toLowerCase()) {
      setError("Only the fund advisor can withdraw. Connect the advisor wallet.");
      return;
    }
    setBusy(true);
    setError(null);
    setTxHash(null);
    try {
      const intent = await api.withdrawIntent(fund.address, address ?? fund.advisor, amount);
      const hash = await submitTransaction(intent.tx);
      setTxHash(hash);
      await waitForTx(hash);
      setBusy(false);
      refresh();
      toast({
        title: "Withdrawal confirmed",
        description: `${amount} tUSD8 returned to the advisor wallet.`,
        tone: "success",
        action: { label: "View transaction", onClick: () => window.open(txUrl(hash) ?? "#", "_blank") },
      });
      onClose();
    } catch (caught) {
      setBusy(false);
      setError(caught instanceof Error ? caught.message : "The withdrawal did not complete.");
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        if (busy) return;
        onClose();
      }}
      title="Withdraw tUSD8"
      description="Only the fund advisor can withdraw. The tokens return to the advisor wallet."
      size="md"
      footer={
        <>
          <Button variant="secondary" size="md" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button
            size="md"
            onClick={() => void submit()}
            loading={busy}
            disabled={!amount || Boolean(amountError) || !correctChain || !contractsReady}
          >
            <ArrowUpFromLine className="size-3.5" aria-hidden="true" />
            Withdraw
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="rounded-lg border border-line bg-surface-3/60 p-3.5">
          <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#94a1b8]">
            Available in this fund
          </p>
          <p className="mt-1 tabular text-[20px] font-semibold text-ink">
            {formatToken(fund?.balance)}
            <span className="ml-1 text-[11px] font-medium text-muted">tUSD8</span>
          </p>
        </div>

        <Field
          label="Amount to withdraw"
          htmlFor="withdraw-amount"
          required
          error={amountError}
          hint="Ungranted tUSD8 remains yours. There is no lock-up or platform fee."
        >
          <Input
            id="withdraw-amount"
            inputMode="decimal"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            placeholder="0.00"
            className="h-12 text-[19px] font-semibold tabular"
            trailing={
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setAmount(fund?.balance ?? "")}
                  className="rounded-md bg-surface-2 px-2 py-1 text-[10px] font-bold uppercase tracking-[0.06em] text-ink-soft hover:bg-[#e6ebf3]"
                >
                  Max
                </button>
                <span className="pr-1 text-[11px] font-semibold text-muted">tUSD8</span>
              </div>
            }
          />
        </Field>

        <div className="flex items-start gap-2 rounded-lg border border-line px-3.5 py-3">
          <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
          <p className="text-[11px] leading-5 text-ink-soft">
            The contract checks that the caller is the advisor. Haawi cannot initiate or block
            a withdrawal.
          </p>
        </div>

        {error && (
          <p className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-3 text-[11.5px] leading-5 text-rose-700">
            <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            {error}
          </p>
        )}
        {txHash && (
          <a
            href={txUrl(txHash) ?? "#"}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#2a5ce6] hover:underline"
          >
            Transaction submitted
            <ExternalLink className="size-3" aria-hidden="true" />
          </a>
        )}
      </div>
    </Modal>
  );
}

