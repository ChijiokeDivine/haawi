"use client";

import {
  createContext,
  useContext,
  useMemo,
} from "react";
import type { AppConfigDto, HealthDto } from "../_lib/types";
import { useApi, useLocalStorage } from "../_lib/hooks";

interface AppContextValue {
  config: AppConfigDto | null;
  configLoading: boolean;
  configError: string | null;
  contractsReady: boolean;
  health: HealthDto | null;
  healthLoading: boolean;
  refreshHealth: () => void;
  preview: boolean;
  hideBalances: boolean;
  setHideBalances: (value: boolean) => void;
  masked: string;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const {
    data: config,
    loading: configLoading,
    error: configError,
  } = useApi<AppConfigDto>("/api/config");
  const {
    data: health,
    loading: healthLoading,
    refresh: refreshHealth,
  } = useApi<HealthDto>("/api/health", { pollMs: 30_000 });
  const [hideBalances, setHideBalances] = useLocalStorage<boolean>(
    "haawi:hide-balances",
    false
  );

  const contractsReady = Boolean(
    config?.contracts?.registry && config?.contracts?.fundFactory
  );

  const preview = false;

  const value = useMemo<AppContextValue>(
    () => ({
      config,
      configLoading,
      configError,
      contractsReady,
      health,
      healthLoading,
      refreshHealth,
      preview,
      hideBalances,
      setHideBalances,
      masked: "••••",
    }),
    [
      config,
      configLoading,
      configError,
      contractsReady,
      health,
      healthLoading,
      refreshHealth,
      hideBalances,
      setHideBalances,
      preview,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error("useApp must be used inside AppProvider");
  return context;
}
