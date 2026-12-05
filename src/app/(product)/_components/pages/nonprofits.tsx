"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Building2,
  Globe,
  HandCoins,
  MapPin,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { api } from "../../_lib/api";
import type { ListResponse, NonprofitDto } from "../../_lib/types";
import { demoNonprofits } from "../../_lib/demo";
import { cn, formatCompact, shortAddress } from "../../_lib/format";
import { useApi } from "../../_lib/hooks";
import { useApp } from "../app-provider";
import { useFund } from "../fund-provider";
import { NonprofitDrawer } from "../nonprofit-drawer";
import { NonprofitWizard } from "../nonprofit-wizard";
import { GrantWizard } from "../grant-wizard";
import { PageHeader } from "../shared";
import {
  Avatar,
  Badge,
  Button,
  ButtonLink,
  Card,
  EmptyState,
  ErrorState,
  SearchInput,
  Select,
  Skeleton,
} from "../ui";

type Sort = "newest" | "name" | "grants";

const CATEGORY_TINTS: Record<string, string> = {
  Education: "bg-[#eef2ff] text-[#2a5ce6]",
  Health: "bg-emerald-50 text-emerald-700",
  "Food security": "bg-amber-50 text-amber-700",
  Climate: "bg-teal-50 text-teal-700",
  Housing: "bg-violet-50 text-violet-700",
  "Arts & culture": "bg-rose-50 text-rose-700",
  "Human rights": "bg-sky-50 text-sky-700",
  Community: "bg-indigo-50 text-indigo-700",
  Other: "bg-surface-2 text-ink-soft",
};

export function NonprofitsPage() {
  const { preview } = useApp();
  const { isDemo } = useFund();

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState<Sort>("newest");
  const [wizardOpen, setWizardOpen] = useState(false);
  const [selected, setSelected] = useState<NonprofitDto | null>(null);
  const [grantTarget, setGrantTarget] = useState<NonprofitDto | null>(null);

  const nonprofitsQuery = useApi<ListResponse<NonprofitDto>>(
    "/api/nonprofits?limit=100"
  );

  const nonprofits = useMemo(() => {
    const data = nonprofitsQuery.data?.data ?? [];
    // Keep the preview narrative self-consistent: demo grants reference demo
    // causes, so the sample registry shows them instead of a single seeded row.
    if (preview && isDemo) return demoNonprofits;
    if (data.length > 0) return data;
    return preview ? demoNonprofits : [];
  }, [nonprofitsQuery.data, isDemo, preview]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const address = params.get("address");
    const wantsRegister = params.get("register") === "1";

    if (wantsRegister) setWizardOpen(true);
    if (address) {
      const local = nonprofits.find(
        (item) => item.address.toLowerCase() === address.toLowerCase()
      );
      if (local) setSelected(local);
      else {
        void api
          .nonprofit(address)
          .then((item) => setSelected(item))
          .catch(() => null);
      }
    }
    if (params.toString()) {
      window.history.replaceState({}, "", "/nonprofits");
    }
    // Intentionally runs once on mount to consume deep links.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const item of nonprofits) {
      if (item.category) set.add(item.category);
    }
    return Array.from(set).sort();
  }, [nonprofits]);

  const activeCount = nonprofits.filter((item) => item.active).length;

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    let list = nonprofits.filter((item) => {
      if (category && item.category !== category) return false;
      if (!needle) return true;
      return [item.name, item.category ?? "", item.description ?? "", item.address]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });

    list = [...list].sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name);
      if (sort === "grants") return (b.grantCount ?? 0) - (a.grantCount ?? 0);
      return new Date(b.registeredAt ?? b.createdAt).getTime() -
        new Date(a.registeredAt ?? a.createdAt).getTime();
    });

    return list;
  }, [nonprofits, search, category, sort]);

  const spotlight = useMemo(
    () =>
      [...nonprofits]
        .filter((item) => item.active)
        .sort((a, b) => (b.grantCount ?? 0) - (a.grantCount ?? 0))[0] ?? null,
    [nonprofits]
  );

  const totalGrants = nonprofits.reduce((sum, item) => sum + (item.grantCount ?? 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Nonprofits"
        actions={
          <Button size="md" onClick={() => setWizardOpen(true)}>
            <Plus className="size-3.5" aria-hidden="true" />
            Register nonprofit
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Registry entries",
            value: String(nonprofits.length),
            icon: Building2,
          },
          {
            label: "Active nonprofits",
            value: String(activeCount),
            icon: ShieldCheck,
          },
          {
            label: "Categories",
            value: String(categories.length),
            icon: MapPin,
          },
          {
            label: "Grants recorded",
            value: String(totalGrants),
            icon: HandCoins,
          },
        ].map((stat) => (
          <Card key={stat.label} className="flex items-start justify-between p-4">
            <div>
              <p className="text-[11px] font-medium text-muted">{stat.label}</p>
              <p className="mt-1 tabular text-[21px] font-semibold tracking-[-0.02em] text-ink">
                {stat.value}
              </p>
            </div>
            <span className="flex size-8 items-center justify-center rounded-lg bg-[#eef2ff] text-[#2a5ce6]">
              <stat.icon className="size-4" aria-hidden="true" />
            </span>
          </Card>
        ))}
      </div>

      {spotlight && !search && !category && (
        <Card className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            {spotlight.category && <Badge tone="slate">{spotlight.category}</Badge>}
            <Badge tone={spotlight.active ? "green" : "slate"} dot>
              {spotlight.active ? "Active" : "Inactive"}
            </Badge>
            <span className="text-[10.5px] text-muted">
              {spotlight.grantCount ?? 0} grants
            </span>
          </div>
          <h2 className="mt-3 text-[22px] font-semibold tracking-[-0.02em] text-ink">
            {spotlight.name}
          </h2>
          {spotlight.description && (
            <p className="mt-1.5 max-w-[640px] text-[12.5px] leading-6 text-muted">
              {spotlight.description}
            </p>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button size="sm" onClick={() => setGrantTarget(spotlight)}>
              <HandCoins className="size-3.5" aria-hidden="true" />
              Grant
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setSelected(spotlight)}
            >
              View details
            </Button>
            {spotlight.website && (
              <a
                href={spotlight.website}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 px-1.5 text-[11.5px] font-semibold text-[#2a5ce6] hover:underline"
              >
                <Globe className="size-3" aria-hidden="true" />
                Website
              </a>
            )}
          </div>
        </Card>
      )}

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1 lg:max-w-[380px]">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search by name, cause, or address…"
          />
        </div>
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="w-[150px]">
            <Select
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              aria-label="Filter by category"
            >
              <option value="">All causes</option>
              {categories.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </Select>
          </div>
          <div className="w-[150px]">
            <Select
              value={sort}
              onChange={(event) => setSort(event.target.value as Sort)}
              aria-label="Sort nonprofits"
            >
              <option value="newest">Newest first</option>
              <option value="name">Name A–Z</option>
              <option value="grants">Most grants</option>
            </Select>
          </div>
          {(search || category) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearch("");
                setCategory("");
              }}
            >
              Clear
            </Button>
          )}
        </div>
      </div>

      {nonprofitsQuery.loading && nonprofits.length === 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Card key={index} className="p-5">
              <div className="flex items-center gap-3">
                <Skeleton className="size-11 rounded-xl" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3 w-2/3" />
                  <Skeleton className="h-2.5 w-1/3" />
                </div>
              </div>
              <Skeleton className="mt-4 h-3 w-full" />
              <Skeleton className="mt-2 h-3 w-4/5" />
              <div className="mt-5 flex gap-2">
                <Skeleton className="h-8 flex-1" />
                <Skeleton className="h-8 w-20" />
              </div>
            </Card>
          ))}
        </div>
      ) : nonprofitsQuery.error && !isDemo && nonprofits.length === 0 ? (
        <Card>
          <ErrorState
            message={nonprofitsQuery.error}
            onRetry={nonprofitsQuery.refresh}
          />
        </Card>
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Search className="size-5" aria-hidden="true" />}
            title={nonprofits.length === 0 ? "No nonprofits registered yet" : "No matches"}
            action={
              nonprofits.length === 0 ? (
                <Button size="sm" onClick={() => setWizardOpen(true)}>
                  <Plus className="size-3.5" aria-hidden="true" />
                  Register a nonprofit
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setSearch("");
                    setCategory("");
                  }}
                >
                  Clear filters
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((nonprofit) => {
            const tint =
              CATEGORY_TINTS[nonprofit.category ?? ""] ?? CATEGORY_TINTS.Other;
            return (
              <Card
                key={nonprofit.address}
                className="group flex flex-col transition-shadow hover:shadow-[0_14px_40px_-24px_rgba(6,18,43,0.35)]"
              >
                <div className="flex flex-1 flex-col p-4 sm:p-5">
                  <div className="flex items-start gap-3">
                    <Avatar
                      name={nonprofit.name}
                      seed={nonprofit.address}
                      size="lg"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="truncate text-[13.5px] font-semibold text-ink">
                          {nonprofit.name}
                        </h3>
                        <Badge tone={nonprofit.active ? "green" : "slate"} dot>
                          {nonprofit.active ? "Active" : "Inactive"}
                        </Badge>
                      </div>
                      <p className="mt-0.5 truncate font-mono text-[10px] text-muted">
                        {shortAddress(nonprofit.address, 6)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    {nonprofit.category && (
                      <span
                        className={cn(
                          "rounded-md px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.05em]",
                          tint
                        )}
                      >
                        {nonprofit.category}
                      </span>
                    )}
                    <span className="text-[9.5px] font-medium text-[#94a1b8]">
                      {nonprofit.grantCount ?? 0} grants
                    </span>
                  </div>

                  <p className="mt-2.5 line-clamp-3 flex-1 text-[11.5px] leading-5 text-muted">
                    {nonprofit.description ??
                      "No description has been published for this registry entry."}
                  </p>

                  {!nonprofit.active && (
                    <p className="mt-2 text-[10.5px] font-medium text-amber-700">
                      Inactive entries cannot receive new grants.
                    </p>
                  )}

                  <div className="mt-4 flex items-center gap-2 border-t border-line pt-3">
                    <Button
                      variant="secondary"
                      size="sm"
                      className="flex-1"
                      onClick={() => setSelected(nonprofit)}
                    >
                      Details
                      <ArrowRight className="size-3" aria-hidden="true" />
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => setGrantTarget(nonprofit)}
                      disabled={!nonprofit.active}
                    >
                      <HandCoins className="size-3.5" aria-hidden="true" />
                      Grant
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <NonprofitDrawer
        nonprofit={selected}
        onClose={() => setSelected(null)}
        onGrant={(nonprofit) => {
          setSelected(null);
          setGrantTarget(nonprofit);
        }}
      />

      <NonprofitWizard
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        onCreated={(nonprofit) => {
          nonprofitsQuery.refresh();
          setSelected(nonprofit);
        }}
      />

      <GrantWizard
        open={Boolean(grantTarget)}
        onClose={() => setGrantTarget(null)}
        initialNonprofit={grantTarget}
        onCreated={() => {
          nonprofitsQuery.refresh();
        }}
      />
    </div>
  );
}
