"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  CircleAlert,
  Clock3,
  ExternalLink,
  HandCoins,
  Landmark,
  Search,
  ShieldCheck,
  TriangleAlert,
  Wallet,
  Zap,
} from "lucide-react";
import { ApiError, api } from "../_lib/api";
import type {
  FundDto,
  GrantDto,
  GrantIntentResponse,
  ListResponse,
  NonprofitDto,
} from "../_lib/types";
import { cn, formatToken, shortAddress } from "../_lib/format";
import { useApi } from "../_lib/hooks";
import { useFund } from "./fund-provider";
import { useApp } from "./app-provider";
import { useToast } from "./toast-provider";
import { useWallet } from "./wallet-provider";
import { StatusBadge } from "./shared";
import {
  Avatar,
  Badge,
  Button,
  ButtonLink,
  Field,
  Input,
  Modal,
  SearchInput,
  Textarea,
} from "./ui";
import { waitForTx } from "../_lib/wallet";

const STEPS = ["Fund", "Nonprofit", "Amount", "Review"];
const QUICK_AMOUNTS = ["100", "500", "1000"];

function syntheticNonprofit(address: string): NonprofitDto {
  return {
    address,
    payout: address,
    name: `Nonprofit ${shortAddress(address, 4)}`,
    slug: "",
    description: "Address entered manually. The contract resolves the active status and payout.",
    website: null,
    category: null,
    logoUrl: null,
    metadataHash: "0x0",
    metadataUri: null,
    active: true,
    registeredTx: null,
    registeredAt: null,
    explorerUrl: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export function GrantWizard({
  open,
  onClose,
  initialNonprofit = null,
  initialAmount = "",
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  initialNonprofit?: NonprofitDto | null;
  initialAmount?: string;
  onCreated: (grant: GrantDto) => void;
}) {
  const { funds, selectedAddress, fund: selectedFund } = useFund();
  const { config } = useApp();
  const relayEnabled = config?.relayer ?? false;
  const {
    connected,
    correctChain,
    connect,
    connecting,
    signGrantData,
    submitGrantDirect,
    switchNetwork,
  } = useWallet();
  const { toast } = useToast();

  const [step, setStep] = useState(0);
  const [fundAddress, setFundAddress] = useState<string | null>(selectedAddress);
  const [nonprofit, setNonprofit] = useState<NonprofitDto | null>(initialNonprofit);
  const [search, setSearch] = useState("");
  const [manual, setManual] = useState(false);
  const [manualAddress, setManualAddress] = useState("");
  const [amount, setAmount] = useState(initialAmount);
  const [memo, setMemo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [phase, setPhase] = useState<string | null>(null);
  const [intent, setIntent] = useState<GrantIntentResponse | null>(null);
  const [signature, setSignature] = useState<string | null>(null);
  const [needsDirect, setNeedsDirect] = useState(false);
  const [result, setResult] = useState<GrantDto | null>(null);

  const nonprofitsQuery = useApi<ListResponse<NonprofitDto>>(
    open ? "/api/nonprofits?active=true&limit=100" : null
  );

  const nonprofits = useMemo(() => nonprofitsQuery.data?.data ?? [], [nonprofitsQuery.data]);

  // The list endpoint is a cheap database read and has no onchain balances.
  // Load the selected fund detail so the grant form shows the real available
  // balance instead of a dash.
  const fundDetailQuery = useApi<FundDto>(
    open && fundAddress ? `/api/funds/${fundAddress}` : null,
    { pollMs: 30_000 }
  );

  const fundDetail =
    fundDetailQuery.data?.address === fundAddress
      ? fundDetailQuery.data
      : selectedFund?.address === fundAddress
        ? selectedFund
        : null;
  const fund = fundDetail ?? funds.find((item) => item.address === fundAddress) ?? null;
  const balance =
    fund?.balance !== null && fund?.balance !== undefined && fund.balance !== ""
      ? Number(fund.balance)
      : null;
  const numericAmount = Number(amount);

  const balanceFor = (item: FundDto) => {
    if (fundDetailQuery.data?.address === item.address) {
      return fundDetailQuery.data.balance;
    }
    if (selectedFund?.address === item.address) return selectedFund.balance;
    return item.balance;
  };

  const balanceLabel = (item: FundDto) => {
    const value = balanceFor(item);
    if (
      (value === null || value === undefined || value === "") &&
      item.address === fundAddress &&
      fundDetailQuery.loading
    ) {
      return "…";
    }
    return formatToken(value);
  };

  const amountError = useMemo(() => {
    if (!amount) return null;
    if (!/^\d+(\.\d{1,6})?$/.test(amount)) {
      return "Use a positive number with at most 6 decimal places.";
    }
    if (numericAmount <= 0) return "Amount must be greater than zero.";
    if (balance !== null && numericAmount > balance) {
      return `This is more than the ${formatToken(balance)} tUSD8 available in the fund.`;
    }
    return null;
  }, [amount, balance, numericAmount]);

  const filteredNonprofits = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return nonprofits;
    return nonprofits.filter((item) =>
      [item.name, item.category ?? "", item.description ?? ""]
        .join(" ")
        .toLowerCase()
        .includes(needle)
    );
  }, [nonprofits, search]);

  const canContinue =
    step === 0
      ? Boolean(fund)
      : step === 1
        ? Boolean(nonprofit)
        : step === 2
          ? Boolean(amount) && !amountError
          : true;

  useEffect(() => {
    if (!open) return;
    setStep(0);
    setFundAddress(selectedAddress);
    setNonprofit(initialNonprofit);
    setSearch("");
    setManual(false);
    setManualAddress("");
    setAmount(initialAmount);
    setMemo("");
    setError(null);
    setPhase(null);
    setIntent(null);
    setSignature(null);
    setNeedsDirect(false);
    setResult(null);
  }, [open, selectedAddress, initialNonprofit, initialAmount]);

  useEffect(() => {
    if (!manual) return;
    const valid = /^0x[a-fA-F0-9]{40}$/.test(manualAddress.trim());
    if (valid) {
      setNonprofit(syntheticNonprofit(manualAddress.trim().toLowerCase()));
    }
  }, [manual, manualAddress]);

  const handleClose = () => {
    if (result) onCreated(result);
    onClose();
  };

  const handleManual = (checked: boolean) => {
    setManual(checked);
    if (checked) {
      setNonprofit(null);
    } else {
      setNonprofit(null);
      setManualAddress("");
    }
  };

  const finish = (grant: GrantDto) => {
    setResult(grant);
    setStep(4);
    setPhase(null);
    setError(null);
    toast({
      title:
        grant.status === "CONFIRMED"
          ? "Grant confirmed"
          : "Grant submitted",
      description: `${grant.amountFormatted} tUSD8 to ${
        grant.nonprofit?.name ?? "the nonprofit"
      }.`,
      tone: "success",
      action: grant.txUrl
        ? { label: "View transaction", onClick: () => window.open(grant.txUrl ?? "#", "_blank") }
        : undefined,
    });
  };

  const submit = async () => {
    if (!connected) {
      const ok = await connect();
      if (!ok) return;
    }
    if (!fund || !nonprofit) return;

    setError(null);
    setNeedsDirect(false);
    setSignature(null);
    setIntent(null);

    try {
      setPhase("Creating the grant intent…");
      const created = await api.grantIntent({
        fundAddress: fund.address,
        nonprofitAddress: nonprofit.address,
        amount,
        memo: memo.trim() || undefined,
      });
      setIntent(created);

      setPhase("Waiting for your wallet signature…");
      const signed = await signGrantData(created.typedData);
      setSignature(signed);

      if (relayEnabled) {
        setPhase("Submitting the signed grant…");
        try {
          const relayed = await api.relayGrant(created.grant.id, signed);
          finish(relayed);
          return;
        } catch {
          // Relayer unavailable; fall back to submitting from the wallet.
        }
      }

      setPhase("Submitting the signed grant from your wallet…");
      const hash = await submitGrantDirect({
        fund: fund.address as `0x${string}`,
        nonprofit: nonprofit.address as `0x${string}`,
        amountRaw: BigInt(created.grant.amount),
        grantId: created.typedData.message.grantId as `0x${string}`,
        memoHash: created.typedData.message.memoHash as `0x${string}`,
        deadline: BigInt(created.typedData.message.deadline),
        signature: signed as `0x${string}`,
      });

      setPhase("Waiting for the transaction to confirm…");
      try {
        await waitForTx(hash);
      } catch {
        // The API and indexer will reconcile a slow receipt.
      }

      setPhase("Recording the transaction…");
      const recorded = await api.submitGrant(created.grant.id, hash);
      finish(recorded);
    } catch (caught) {
      setPhase(null);
      setNeedsDirect(true);
      setError(
        caught instanceof ApiError || caught instanceof Error
          ? caught.message
          : "Could not submit the grant."
      );
    }
  };

  const submitDirect = async () => {
    if (!fund || !nonprofit || !intent || !signature) return;
    setError(null);
    try {
      setPhase("Submitting from your wallet…");
      const hash = await submitGrantDirect({
        fund: fund.address as `0x${string}`,
        nonprofit: nonprofit.address as `0x${string}`,
        amountRaw: BigInt(intent.grant.amount),
        grantId: intent.typedData.message.grantId as `0x${string}`,
        memoHash: intent.typedData.message.memoHash as `0x${string}`,
        deadline: BigInt(intent.typedData.message.deadline),
        signature: signature as `0x${string}`,
      });

      setPhase("Waiting for the transaction to confirm…");
      try {
        await waitForTx(hash);
      } catch {
        // The API and indexer will reconcile a slow receipt.
      }

      setPhase("Recording the transaction…");
      const recorded = await api.submitGrant(intent.grant.id, hash);
      finish(recorded);
    } catch (caught) {
      setPhase(null);
      setError(
        caught instanceof Error ? caught.message : "Direct submission failed."
      );
    }
  };

  const next = () => {
    setError(null);
    if (step === 3) {
      void submit();
      return;
    }
    setStep((current) => Math.min(current + 1, 3));
  };

  const back = () => {
    setError(null);
    setStep((current) => Math.max(current - 1, 0));
  };

  const reset = () => {
    setStep(0);
    setAmount("");
    setMemo("");
    setIntent(null);
    setSignature(null);
    setNeedsDirect(false);
    setResult(null);
    setError(null);
    setPhase(null);
  };

  const stepFooter =
    step === 4 ? (
      <>
        <Button variant="secondary" size="md" onClick={reset}>
          Make another
        </Button>
        <Button
          size="md"
          onClick={() => {
            if (result) onCreated(result);
            onClose();
          }}
        >
          View grant
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Button>
      </>
    ) : (
      <>
        {step > 0 && (
          <Button variant="ghost" size="md" onClick={back} disabled={Boolean(phase)}>
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            Back
          </Button>
        )}
        <div className="flex-1" />
        <Button
          variant="secondary"
          size="md"
          onClick={handleClose}
          disabled={Boolean(phase)}
        >
          Cancel
        </Button>
        <Button
          size="md"
          onClick={next}
          disabled={!canContinue || Boolean(phase) || (step === 3 && !correctChain)}
          loading={Boolean(phase)}
        >
          {step === 3 ? (
            <>
              <ShieldCheck className="size-3.5" aria-hidden="true" />
              Sign &amp; submit
            </>
          ) : (
            <>
              Continue
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </>
          )}
        </Button>
      </>
    );

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={step === 4 ? "Grant submitted" : "Make a grant"}
      description={
        step === 4
          ? "The signature did its job. Here is what the chain recorded."
          : "Choose a cause, set an amount, then sign once from your wallet."
      }
      size="xl"
      footer={stepFooter}
    >
      {step < 4 && (
        <div className="mb-5">
          <div className="flex items-center gap-1.5">
            {STEPS.map((label, index) => {
              const active = index === step;
              const done = index < step;
              return (
                <div key={label} className="flex flex-1 items-center gap-1.5">
                  <span
                    className={cn(
                      "flex size-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold transition-colors",
                      active
                        ? "bg-[#2a5ce6] text-white"
                        : done
                          ? "bg-emerald-100 text-emerald-700"
                          : "border border-line bg-white text-[#a4b0c4]"
                    )}
                  >
                    {done ? <Check className="size-3" aria-hidden="true" /> : index + 1}
                  </span>
                  <span
                    className={cn(
                      "hidden text-[11px] font-semibold sm:block",
                      active ? "text-ink" : "text-muted"
                    )}
                  >
                    {label}
                  </span>
                  {index < STEPS.length - 1 && (
                    <span
                      className={cn(
                        "mx-1 h-px flex-1",
                        done ? "bg-emerald-300" : "bg-line"
                      )}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {step === 0 && (
        <div className="space-y-3">
          {funds.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#cfd8ea] bg-surface-3 px-5 py-8 text-center">
              <Landmark className="mx-auto size-7 text-[#94a1b8]" aria-hidden="true" />
              <p className="mt-3 text-[13px] font-semibold text-ink">No fund yet</p>
              <p className="mx-auto mt-1 max-w-[320px] text-[12px] leading-5 text-muted">
                Open a giving fund first. It is a personal contract that holds your tUSD8
                and records every grant.
              </p>
              <ButtonLink href="/fund?create=1" size="sm" className="mt-4">
                Open a giving fund
              </ButtonLink>
            </div>
          ) : (
            <>
              <p className="text-[12px] text-muted">
                Grants leave the fund you choose. Each fund has its own onchain balance and
                history.
              </p>
              {funds.map((item) => {
                const active = item.address === fundAddress;
                return (
                  <button
                    key={item.address}
                    type="button"
                    onClick={() => setFundAddress(item.address)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-lg border p-3.5 text-left transition-colors",
                      active
                        ? "border-[#2a5ce6] bg-[#eef2ff]/55 ring-1 ring-[#2a5ce6]/20"
                        : "border-line bg-white hover:border-[#cfd8ea] hover:bg-surface-3"
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-10 shrink-0 items-center justify-center rounded-lg",
                        active ? "bg-[#2a5ce6] text-white" : "bg-surface-2 text-[#5c6b85]"
                      )}
                    >
                      <Landmark className="size-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12.5px] font-semibold text-ink">
                        {item.name}
                      </span>
                      <span className="mt-0.5 block truncate font-mono text-[10.5px] text-muted">
                        {shortAddress(item.address, 6)}
                      </span>
                    </span>
                    <span className="text-right">
                      <span className="block tabular text-[13px] font-semibold text-ink">
                        {balanceLabel(item)}
                      </span>
                      <span className="block text-[9.5px] font-medium uppercase tracking-[0.08em] text-muted">
                        tUSD8
                      </span>
                    </span>
                    {active && (
                      <CheckCircle2 className="size-4 shrink-0 text-[#2a5ce6]" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </>
          )}
        </div>
      )}

      {step === 1 && (
        <div className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search by name, cause, or description…"
              className="flex-1"
            />
            <Button
              variant={manual ? "soft" : "secondary"}
              size="md"
              onClick={() => handleManual(!manual)}
            >
              <Search className="size-3.5" aria-hidden="true" />
              {manual ? "Browse list" : "Paste address"}
            </Button>
          </div>

          {manual ? (
            <div className="rounded-lg border border-line bg-surface-3/60 p-4">
              <Field
                label="Nonprofit admin address"
                htmlFor="grant-nonprofit-address"
                hint="The intent endpoint checks the onchain registry and resolves the payout address."
                error={
                  manualAddress && !/^0x[a-fA-F0-9]{40}$/.test(manualAddress.trim())
                    ? "Enter a valid 0x-prefixed 40-character address."
                    : undefined
                }
              >
                <Input
                  id="grant-nonprofit-address"
                  value={manualAddress}
                  onChange={(event) => setManualAddress(event.target.value)}
                  placeholder="0x…"
                  className="font-mono text-[12px]"
                />
              </Field>
              {nonprofit && (
                <p className="mt-2 flex items-center gap-1.5 text-[11px] text-emerald-700">
                  <Check className="size-3.5" aria-hidden="true" />
                  Ready to grant to {shortAddress(nonprofit.address, 5)}
                </p>
              )}
            </div>
          ) : filteredNonprofits.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#cfd8ea] bg-surface-3 px-5 py-8 text-center">
              <p className="text-[12.5px] font-semibold text-ink">No matching nonprofits</p>
              <p className="mt-1 text-[11.5px] text-muted">
                Try another search, or paste an admin address directly.
              </p>
            </div>
          ) : (
            <div className="scrollbar-slim max-h-[330px] space-y-1.5 overflow-y-auto pr-1">
              {filteredNonprofits.map((item) => {
                const active = item.address === nonprofit?.address;
                return (
                  <button
                    key={item.address}
                    type="button"
                    onClick={() => setNonprofit(item)}
                    className={cn(
                      "flex w-full items-start gap-3 rounded-lg border p-3 text-left transition-colors",
                      active
                        ? "border-[#2a5ce6] bg-[#eef2ff]/55 ring-1 ring-[#2a5ce6]/20"
                        : "border-line bg-white hover:border-[#cfd8ea] hover:bg-surface-3"
                    )}
                  >
                    <Avatar name={item.name} seed={item.address} size="md" />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-[12.5px] font-semibold text-ink">
                          {item.name}
                        </span>
                        {item.category && <Badge tone="slate">{item.category}</Badge>}
                      </span>
                      <span className="mt-0.5 line-clamp-1 block text-[11px] leading-5 text-muted">
                        {item.description ?? "Registered on the open nonprofit registry."}
                      </span>
                    </span>
                    {active ? (
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#2a5ce6]" aria-hidden="true" />
                    ) : (
                      <span className="mt-1 size-3.5 shrink-0 rounded-full border border-[#cfd8ea]" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <div className="rounded-lg border border-line bg-surface-3/60 p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11.5px] text-muted">Available in this fund</span>
              <span className="tabular text-[13px] font-semibold text-ink">
                {fund?.balance == null && fundDetailQuery.loading
                  ? "…"
                  : formatToken(fund?.balance)}{" "}
                <span className="text-[10px] font-medium text-muted">tUSD8</span>
              </span>
            </div>
          </div>

          <Field
            label="Grant amount"
            htmlFor="grant-amount"
            required
            error={amountError}
            hint="Denominated in tUSD8. The amount leaves your fund only when the grant confirms."
          >
            <Input
              id="grant-amount"
              inputMode="decimal"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="0.00"
              className="h-12 text-[19px] font-semibold tabular"
              trailing={
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setAmount(balance ? String(balance) : "")}
                    className="rounded-md bg-surface-2 px-2 py-1 text-[10px] font-bold uppercase tracking-[0.06em] text-ink-soft hover:bg-[#e6ebf3]"
                  >
                    Max
                  </button>
                  <span className="pr-1 text-[11px] font-semibold text-muted">tUSD8</span>
                </div>
              }
            />
          </Field>

          <div className="flex flex-wrap gap-2">
            {QUICK_AMOUNTS.map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setAmount(value)}
                className="rounded-lg border border-line bg-white px-3 py-1.5 text-[11.5px] font-semibold text-ink-soft transition-colors hover:border-[#2a5ce6]/40 hover:bg-[#eef2ff]/60 hover:text-[#2a5ce6]"
              >
                {value} tUSD8
              </button>
            ))}
          </div>

          <Field
            label="Memo"
            htmlFor="grant-memo"
            hint={`Optional. Stored as a hash onchain, so the public chain does not reveal the text. ${memo.length}/280`}
          >
            <Textarea
              id="grant-memo"
              value={memo}
              onChange={(event) => setMemo(event.target.value.slice(0, 280))}
              placeholder="What is this grant for?"
              rows={3}
            />
          </Field>

          <div className="flex items-start gap-2.5 rounded-lg border border-line bg-surface-3 px-3.5 py-3">
            <Zap className="mt-0.5 size-4 shrink-0 text-[#2a5ce6]" aria-hidden="true" />
            <p className="text-[11px] leading-5 text-ink-soft">
              <span className="font-semibold text-ink">No approval queue.</span> The intent
              endpoint checks the fund balance and registry status, then returns EIP-712
              typed data for your wallet to sign.
            </p>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4">
          <div className="rounded-lg border border-line p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <Avatar
                  name={nonprofit?.name ?? "Nonprofit"}
                  seed={nonprofit?.address}
                  size="lg"
                />
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold text-ink">
                    {nonprofit?.name}
                  </p>
                  <p className="mt-0.5 truncate font-mono text-[10.5px] text-muted">
                    {shortAddress(nonprofit?.address, 6)}
                  </p>
                </div>
              </div>
              <p className="tabular text-[22px] font-semibold tracking-[-0.02em] text-ink">
                {amount}
                <span className="ml-1 text-[11px] font-semibold text-muted">tUSD8</span>
              </p>
            </div>
            <div className="mt-4 space-y-0 divide-y divide-line border-t border-line pt-1 text-[11.5px]">
              <div className="flex items-center justify-between py-2">
                <span className="text-muted">From fund</span>
                <span className="max-w-[60%] truncate font-medium text-ink">
                  {fund?.name}
                </span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-muted">Memo</span>
                <span className="max-w-[60%] truncate text-right font-medium text-ink">
                  {memo.trim() || "No memo"}
                </span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-muted">Network</span>
                <span className="font-medium text-ink">QDay Aevum · 44005</span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-muted">Gas</span>
                <span className="text-right font-medium text-ink">
                  {relayEnabled ? "Paid by the relayer" : "Paid by your wallet"}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-lg border border-[#cddaff] bg-[#f4f7ff] px-3.5 py-3">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[#2a5ce6]" aria-hidden="true" />
            <p className="text-[11px] leading-5 text-[#33436a]">
              Signing is free and off-chain. The signature is bound to this fund, nonprofit,
              amount, memo hash, nonce, and a 15-minute deadline, so it cannot be replayed or
              changed after signing.
            </p>
          </div>

          {!correctChain && connected && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-3">
              <p className="flex items-center gap-2 text-[11.5px] text-rose-700">
                <TriangleAlert className="size-3.5" aria-hidden="true" />
                Your wallet is on another network.
              </p>
              <Button
                variant="secondary"
                size="sm"
                onClick={async () => {
                  const ok = await switchNetwork();
                  if (!ok) toast({ title: "Could not switch network", tone: "error" });
                }}
              >
                Switch network
              </Button>
            </div>
          )}

          {phase && (
            <div className="rounded-lg border border-[#cddaff] bg-[#f4f7ff] px-3.5 py-3">
              <p className="flex items-center gap-2 text-[11.5px] font-semibold text-[#2a5ce6]">
                <Clock3 className="size-3.5 animate-pulse" aria-hidden="true" />
                {phase}
              </p>
              {signature && !needsDirect && (
                <p className="mt-1.5 font-mono text-[10px] text-[#64749a]">
                  Signature {signature.slice(0, 18)}…{signature.slice(-10)}
                </p>
              )}
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-3">
              <p className="flex items-start gap-2 text-[11.5px] leading-5 text-rose-700">
                <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                {error}
              </p>
              {needsDirect && (
                <Button
                  size="sm"
                  className="mt-3"
                  onClick={() => void submitDirect()}
                  loading={Boolean(phase)}
                  disabled={!correctChain}
                >
                  <Wallet className="size-3.5" aria-hidden="true" />
                  Submit directly from wallet
                </Button>
              )}
            </div>
          )}

          {!connected && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-line px-3.5 py-3">
              <p className="text-[11.5px] text-muted">Connect your wallet to sign this grant.</p>
              <Button size="sm" onClick={() => void connect()} loading={connecting}>
                <Wallet className="size-3.5" aria-hidden="true" />
                Connect
              </Button>
            </div>
          )}
        </div>
      )}

      {step === 4 && result && (
        <div className="py-2 text-center">
          <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-emerald-50 ring-8 ring-emerald-50/60">
            <CheckCircle2 className="size-7 text-emerald-600" aria-hidden="true" />
          </div>
          <h3 className="mt-4 text-[19px] font-semibold tracking-[-0.02em] text-ink">
            {result.status === "CONFIRMED" ? "Grant confirmed" : "Grant submitted"}
          </h3>
          <p className="mx-auto mt-1.5 max-w-[420px] text-[12.5px] leading-5 text-muted">
            {result.amountFormatted} tUSD8 to {result.nonprofit?.name ?? "the nonprofit"}.
            {result.status === "CONFIRMED"
              ? " The transaction is in a confirmed block."
              : " The transaction is broadcast and waiting for confirmation."}
          </p>

          <div className="mx-auto mt-5 max-w-[420px] rounded-lg border border-line bg-surface-3/60 p-4 text-left">
            <div className="flex items-center justify-between">
              <span className="text-[11.5px] text-muted">Status</span>
              <StatusBadge status={result.status} />
            </div>
            <div className="mt-2 flex items-center justify-between">
              <span className="text-[11.5px] text-muted">Amount</span>
              <span className="tabular text-[12px] font-semibold text-ink">
                {result.amountFormatted} tUSD8
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between gap-3">
              <span className="text-[11.5px] text-muted">Transaction</span>
              {result.txUrl ? (
                <a
                  href={result.txUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-[10.5px] font-semibold text-[#2a5ce6] hover:underline"
                >
                  {shortAddress(result.txHash, 6)}
                  <ExternalLink className="size-3" aria-hidden="true" />
                </a>
              ) : (
                <span className="font-mono text-[10.5px] text-muted">Pending</span>
              )}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <ButtonLink href="/activity" variant="secondary" size="sm" onClick={onClose}>
              Open audit ledger
            </ButtonLink>
            <Link
              href={`/nonprofits?address=${result.nonprofitAddress}`}
              onClick={onClose}
              className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#2a5ce6] hover:underline"
            >
              View nonprofit
              <ArrowRight className="size-3" aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}

      {step < 4 && (
        <p className="mt-5 flex items-center justify-center gap-1.5 text-[10px] text-muted">
          <HandCoins className="size-3" aria-hidden="true" />
          Haawi never holds the money and cannot move it without your signature.
        </p>
      )}
    </Modal>
  );
}
