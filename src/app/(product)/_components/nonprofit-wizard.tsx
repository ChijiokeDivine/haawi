"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CircleAlert,
  Globe,
  Loader2,
  MapPin,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
  UserRound,
  Wallet,
} from "lucide-react";
import { ApiError, api } from "../_lib/api";
import type { NonprofitDto } from "../_lib/types";
import { cn } from "../_lib/format";
import { useApp } from "./app-provider";
import { useToast } from "./toast-provider";
import { useWallet } from "./wallet-provider";
import { Button, Field, Input, Modal, Select, Textarea } from "./ui";
import { waitForTx } from "../_lib/wallet";

const STEPS = ["Profile", "Payout", "Review"];
const CATEGORIES = [
  "Education",
  "Health",
  "Food security",
  "Climate",
  "Housing",
  "Arts & culture",
  "Human rights",
  "Community",
  "Other",
];

export function NonprofitWizard({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (nonprofit: NonprofitDto) => void;
}) {
  const { connected, address, correctChain, connect, connecting, submitTransaction, switchNetwork } =
    useWallet();
  const { contractsReady, config } = useApp();
  const { toast } = useToast();

  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [website, setWebsite] = useState("");
  const [category, setCategory] = useState("");
  const [admin, setAdmin] = useState("");
  const [payout, setPayout] = useState("");
  const [samePayout, setSamePayout] = useState(true);
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<NonprofitDto | null>(null);

  useEffect(() => {
    if (!open) return;
    setStep(0);
    setName("");
    setDescription("");
    setWebsite("");
    setCategory("");
    setAdmin(address ?? "");
    setPayout(address ?? "");
    setSamePayout(true);
    setBusy(false);
    setPhase(null);
    setError(null);
    setCreated(null);
  }, [open, address]);

  useEffect(() => {
    if (samePayout && admin) setPayout(admin);
  }, [samePayout, admin]);

  const nameError = useMemo(() => {
    if (!name.trim()) return "Enter the nonprofit's name.";
    if (name.trim().length < 2) return "Use at least 2 characters.";
    if (name.trim().length > 80) return "Keep the name under 80 characters.";
    return null;
  }, [name]);

  const adminError =
    admin && !/^0x[a-fA-F0-9]{40}$/.test(admin.trim())
      ? "Enter a valid 0x-prefixed address."
      : null;
  const payoutError =
    payout && !/^0x[a-fA-F0-9]{40}$/.test(payout.trim())
      ? "Enter a valid 0x-prefixed address."
      : null;

  const websiteError = useMemo(() => {
    if (!website.trim()) return null;
    try {
      const parsed = new URL(website.trim());
      if (!["http:", "https:"].includes(parsed.protocol)) return "Use an https:// link.";
      return null;
    } catch {
      return "Enter a full URL, for example https://example.org.";
    }
  }, [website]);

  const canContinue =
    step === 0
      ? !nameError && !websiteError
      : step === 1
        ? Boolean(admin) && !adminError && Boolean(payout) && !payoutError
        : true;

  const submit = async () => {
    if (!connected) {
      const ok = await connect();
      if (!ok) return;
    }
    if (!contractsReady) {
      setError(
        "The nonprofit registry is not deployed on this environment yet. Set QDAY_REGISTRY_ADDRESS, deploy the contracts, then try again."
      );
      return;
    }
    if (!admin || !payout || adminError || payoutError) return;

    setBusy(true);
    setError(null);
    try {
      setPhase("Preparing the registry transaction…");
      const intent = await api.nonprofitIntent({
        admin: admin.trim(),
        payout: payout.trim(),
        name: name.trim(),
        description: description.trim() || undefined,
        website: website.trim() || undefined,
        category: category || undefined,
      });

      setPhase("Confirm the registration in your wallet…");
      const hash = await submitTransaction(intent.tx);

      setPhase("Waiting for the registration to confirm…");
      await waitForTx(hash).catch(() => null);

      const nonprofit: NonprofitDto = {
        address: admin.trim(),
        payout: payout.trim(),
        name: name.trim(),
        slug: "",
        description: description.trim() || null,
        website: website.trim() || null,
        category: category || null,
        logoUrl: null,
        metadataHash: intent.metadataHash,
        metadataUri: intent.metadataUri,
        active: true,
        registeredTx: hash,
        registeredAt: new Date().toISOString(),
        explorerUrl: config?.chain.explorerUrl
          ? `${config.chain.explorerUrl}/address/${admin.trim()}`
          : null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      setCreated(nonprofit);
      setPhase(null);
      setBusy(false);
      toast({
        title: "Nonprofit registered",
        description: `${nonprofit.name} is now in the open registry.`,
        tone: "success",
        action: {
          label: "View transaction",
          onClick: () => {
            if (config?.chain.explorerUrl) {
              window.open(`${config.chain.explorerUrl}/tx/${hash}`, "_blank");
            }
          },
        },
      });
    } catch (caught) {
      setBusy(false);
      setPhase(null);
      setError(
        caught instanceof ApiError || caught instanceof Error
          ? caught.message
          : "The nonprofit could not be registered."
      );
    }
  };

  const next = () => {
    setError(null);
    if (step === 2) {
      void submit();
      return;
    }
    setStep((current) => Math.min(current + 1, 2));
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        if (busy) return;
        onClose();
      }}
      title={created ? "Registry entry created" : "Register a nonprofit"}
      description={
        created
          ? "Anyone can now verify the registration onchain and grant to this cause."
          : "The registry is permissionless. Registration does not imply verification."
      }
      size="lg"
      footer={
        created ? (
          <Button
            size="md"
            onClick={() => {
              onCreated(created);
              onClose();
            }}
          >
            View nonprofit
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Button>
        ) : (
          <>
            {step > 0 && (
              <Button
                variant="ghost"
                size="md"
                onClick={() => setStep((current) => Math.max(current - 1, 0))}
                disabled={busy}
              >
                <ArrowLeft className="size-3.5" aria-hidden="true" />
                Back
              </Button>
            )}
            <div className="flex-1" />
            <Button variant="secondary" size="md" onClick={onClose} disabled={busy}>
              Cancel
            </Button>
            <Button
              size="md"
              onClick={next}
              disabled={!canContinue || busy || (step === 2 && !correctChain)}
              loading={busy}
            >
              {step === 2 ? (
                <>
                  <ShieldCheck className="size-3.5" aria-hidden="true" />
                  Register onchain
                </>
              ) : (
                <>
                  Continue
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </>
              )}
            </Button>
          </>
        )
      }
    >
      {created ? (
        <div className="py-2 text-center">
          <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-emerald-50 ring-8 ring-emerald-50/70">
            <CheckCircle2 className="size-7 text-emerald-600" aria-hidden="true" />
          </div>
          <h3 className="mt-4 text-[18px] font-semibold tracking-[-0.02em] text-ink">
            {created.name}
          </h3>
          <p className="mx-auto mt-1.5 max-w-[420px] text-[12.5px] leading-5 text-muted">
            The entry is active in the registry. Grants to this nonprofit now resolve to the
            payout address you set.
          </p>
          <div className="mx-auto mt-4 max-w-[420px] text-left">
          </div>
        </div>
      ) : (
        <>
          <div className="mb-5 flex items-center gap-1.5">
            {STEPS.map((label, index) => {
              const active = index === step;
              const done = index < step;
              return (
                <div key={label} className="flex flex-1 items-center gap-1.5">
                  <span
                    className={cn(
                      "flex size-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold",
                      active
                        ? "bg-[#2a5ce6] text-white"
                        : done
                          ? "bg-emerald-100 text-emerald-700"
                          : "border border-line bg-white text-[#a4b0c4]"
                    )}
                  >
                    {done ? <CheckCircle2 className="size-3" aria-hidden="true" /> : index + 1}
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
                      className={cn("mx-1 h-px flex-1", done ? "bg-emerald-300" : "bg-line")}
                    />
                  )}
                </div>
              );
            })}
          </div>

          {step === 0 && (
            <div className="space-y-4">
              <Field
                label="Nonprofit name"
                htmlFor="np-name"
                required
                error={name.trim() ? nameError : undefined}
                hint="Use the name donors will recognise. It is stored in the metadata document."
              >
                <Input
                  id="np-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="e.g. River Clinic Trust"
                  maxLength={80}
                  autoFocus
                />
              </Field>

              <Field
                label="Description"
                htmlFor="np-description"
                hint={`${description.length}/600 · What the cause does and who it serves.`}
              >
                <Textarea
                  id="np-description"
                  value={description}
                  onChange={(event) => setDescription(event.target.value.slice(0, 600))}
                  placeholder="A short, concrete description of the work."
                  rows={3}
                />
              </Field>

              <div className="grid gap-3 sm:grid-cols-2">
                <Field
                  label="Category"
                  htmlFor="np-category"
                  hint="Used for discovery and giving breakdowns."
                >
                  <Select
                    id="np-category"
                    value={category}
                    onChange={(event) => setCategory(event.target.value)}
                  >
                    <option value="">Select a cause</option>
                    {CATEGORIES.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </Select>
                </Field>

                <Field
                  label="Website"
                  htmlFor="np-website"
                  error={website.trim() ? websiteError : undefined}
                  hint="Optional public link."
                >
                  <Input
                    id="np-website"
                    value={website}
                    onChange={(event) => setWebsite(event.target.value)}
                    placeholder="https://example.org"
                    leading={<Globe className="size-4" aria-hidden="true" />}
                  />
                </Field>
              </div>

              <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3">
                <TriangleAlert
                  className="mt-0.5 size-4 shrink-0 text-amber-600"
                  aria-hidden="true"
                />
                <p className="text-[11px] leading-5 text-amber-800">
                  <span className="font-semibold">Permissionless registry.</span> Haawi does
                  not verify identity, charitable status, or payout ownership. Spam and
                  duplicate entries are possible, so donors should verify before granting.
                </p>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <Field
                label="Admin address"
                htmlFor="np-admin"
                required
                error={adminError ?? undefined}
                hint="The wallet that controls this registry entry and can update its payout."
              >
                <Input
                  id="np-admin"
                  value={admin}
                  onChange={(event) => setAdmin(event.target.value)}
                  placeholder="0x…"
                  className="font-mono text-[12px]"
                  leading={<UserRound className="size-4" aria-hidden="true" />}
                />
              </Field>

              <div className="rounded-xl border border-line">
                <label className="flex cursor-pointer items-start gap-3 p-3.5">
                  <input
                    type="checkbox"
                    checked={samePayout}
                    onChange={(event) => setSamePayout(event.target.checked)}
                    className="mt-0.5 size-4 rounded border-[#cfd8ea] text-[#2a5ce6] focus:ring-[#2a5ce6]"
                  />
                  <span>
                    <span className="block text-[12px] font-semibold text-ink">
                      Payout is the admin wallet
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-4 text-muted">
                      Uncheck if grants should be delivered to a separate treasury or multisig.
                    </span>
                  </span>
                </label>
              </div>

              <Field
                label="Payout address"
                htmlFor="np-payout"
                required
                error={payoutError ?? undefined}
                hint="Grants are sent here. Changing it later requires the admin signature."
              >
                <Input
                  id="np-payout"
                  value={payout}
                  onChange={(event) => {
                    setSamePayout(false);
                    setPayout(event.target.value);
                  }}
                  placeholder="0x…"
                  className="font-mono text-[12px]"
                  leading={<Wallet className="size-4" aria-hidden="true" />}
                />
              </Field>

              {admin && payout && admin.toLowerCase() === payout.toLowerCase() && (
                <p className="flex items-center gap-1.5 text-[11px] text-muted">
                  <MapPin className="size-3.5" aria-hidden="true" />
                  Admin and payout resolve to the same address.
                </p>
              )}

              {!connected && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-line px-3.5 py-3">
                  <p className="text-[11.5px] text-muted">
                    Connect the admin wallet to register.
                  </p>
                  <Button size="sm" onClick={() => void connect()} loading={connecting}>
                    <Wallet className="size-3.5" aria-hidden="true" />
                    Connect
                  </Button>
                </div>
              )}

              {!contractsReady && (
                <p className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-[11px] leading-5 text-amber-800">
                  <Sparkles className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  The registry contract is not configured in this environment, so onchain
                  registration is disabled.
                </p>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="rounded-xl border border-line p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#94a1b8]">
                      Registry entry
                    </p>
                    <p className="mt-1 text-[17px] font-semibold text-ink">{name.trim()}</p>
                    {category && (
                      <p className="mt-0.5 text-[11.5px] text-muted">{category}</p>
                    )}
                  </div>
                  <ShieldCheck className="size-5 text-emerald-600" aria-hidden="true" />
                </div>
                {description.trim() && (
                  <p className="mt-3 border-t border-line pt-3 text-[12px] leading-5 text-ink-soft">
                    {description.trim()}
                  </p>
                )}
                <div className="mt-3 space-y-1 border-t border-line pt-2 text-[11.5px]">
                  <div className="flex items-center justify-between gap-3 py-1">
                    <span className="text-muted">Admin</span>
                    <span className="font-mono text-[10.5px] text-ink">{admin}</span>
                  </div>
                  <div className="flex items-center justify-between gap-3 py-1">
                    <span className="text-muted">Payout</span>
                    <span className="font-mono text-[10.5px] text-ink">{payout}</span>
                  </div>
                  {website.trim() && (
                    <div className="flex items-center justify-between gap-3 py-1">
                      <span className="text-muted">Website</span>
                      <span className="truncate text-[10.5px] text-ink">{website.trim()}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-3 py-1">
                    <span className="text-muted">Network</span>
                    <span className="text-[11.5px] font-medium text-ink">QDay Aevum · 44005</span>
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-xl border border-[#cddaff] bg-[#f4f7ff] px-3.5 py-3">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[#2a5ce6]" aria-hidden="true" />
                <p className="text-[11px] leading-5 text-[#33436a]">
                  Registration is a normal contract call: you pay gas and the entry becomes
                  public. Haawi cannot approve or reject it.
                </p>
              </div>

              {connected && !correctChain && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3">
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
                    Switch
                  </Button>
                </div>
              )}

              {phase && (
                <p className="flex items-center gap-2 rounded-xl border border-[#cddaff] bg-[#f4f7ff] px-3.5 py-3 text-[11.5px] font-medium text-[#2a5ce6]">
                  <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                  {phase}
                </p>
              )}

              {error && (
                <p className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-[11.5px] leading-5 text-rose-700">
                  <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                  {error}
                </p>
              )}
            </div>
          )}
        </>
      )}
    </Modal>
  );
}
