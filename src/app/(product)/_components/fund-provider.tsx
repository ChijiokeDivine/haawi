"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
} from "react";
import type { FundDto, ListResponse } from "../_lib/types";
import { DEMO_FUND_ADDRESS, demoFunds } from "../_lib/demo";
import { useApi, useLocalStorage } from "../_lib/hooks";
import { useApp } from "./app-provider";
import { useWallet } from "./wallet-provider";

interface FundContextValue {
  funds: FundDto[];
  fund: FundDto | null;
  selectedAddress: string | null;
  selectFund: (address: string) => void;
  addFund: (fund: FundDto) => void;
  loading: boolean;
  error: string | null;
  refresh: () => void;
  isDemo: boolean;
  hasWalletFund: boolean;
}

const FundContext = createContext<FundContextValue | null>(null);

export function FundProvider({ children }: { children: React.ReactNode }) {
  const { address, connected } = useWallet();
  const { preview } = useApp();
  const [storedAddress, setStoredAddress] = useLocalStorage<string | null>(
    "haawi:selected-fund",
    null
  );

  const fundsQuery = useApi<ListResponse<FundDto>>(
    connected && address ? `/api/funds?advisor=${address}&limit=50` : null
  );

  const realFunds = fundsQuery.data?.data ?? [];
  const isDemo = preview && realFunds.length === 0;
  const funds = isDemo ? demoFunds : realFunds;

  const selectedAddress =
    funds.find((item) => item.address === storedAddress)?.address ??
    funds[0]?.address ??
    null;

  const fundQuery = useApi<FundDto>(
    selectedAddress && !isDemo ? `/api/funds/${selectedAddress}` : null,
    { pollMs: 30_000 }
  );

  useEffect(() => {
    if (selectedAddress && selectedAddress !== storedAddress) {
      setStoredAddress(selectedAddress);
    }
  }, [selectedAddress, storedAddress, setStoredAddress]);

  const refresh = useCallback(() => {
    fundsQuery.refresh();
    fundQuery.refresh();
  }, [fundsQuery, fundQuery]);

  const addFund = useCallback(
    (next: FundDto) => {
      fundsQuery.setData((current) => {
        const existing = current?.data ?? [];
        if (existing.some((item) => item.address === next.address)) {
          return current;
        }
        return {
          data: [next, ...existing],
          count: (current?.count ?? existing.length) + 1,
        };
      });
      setStoredAddress(next.address);
    },
    [fundsQuery, setStoredAddress]
  );

  const value = useMemo<FundContextValue>(() => {
    const base = funds.find((item) => item.address === selectedAddress) ?? null;
    const detail = isDemo ? base : fundQuery.data ?? base;
    const mergedFunds = detail
      ? funds.map((item) =>
          item.address === detail.address ? { ...item, ...detail } : item
        )
      : funds;
    return {
      funds: mergedFunds,
      fund: detail,
      selectedAddress,
      selectFund: (next: string) => setStoredAddress(next),
      addFund,
      loading: connected ? fundsQuery.loading : false,
      error: connected && !isDemo ? fundsQuery.error : null,
      refresh,
      isDemo,
      hasWalletFund: realFunds.length > 0,
    };
  }, [
    funds,
    selectedAddress,
    isDemo,
    fundQuery.data,
    setStoredAddress,
    addFund,
    connected,
    fundsQuery.loading,
    fundsQuery.error,
    refresh,
    realFunds.length,
  ]);

  return <FundContext.Provider value={value}>{children}</FundContext.Provider>;
}

export function useFund() {
  const context = useContext(FundContext);
  if (!context) throw new Error("useFund must be used inside FundProvider");
  return context;
}

export { DEMO_FUND_ADDRESS };
