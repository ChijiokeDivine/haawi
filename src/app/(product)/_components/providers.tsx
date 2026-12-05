"use client";

import { AppProvider } from "./app-provider";
import { FundProvider } from "./fund-provider";
import { ToastProvider } from "./toast-provider";
import { WalletProvider } from "./wallet-provider";

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <ToastProvider>
      <AppProvider>
        <WalletProvider>
          <FundProvider>{children}</FundProvider>
        </WalletProvider>
      </AppProvider>
    </ToastProvider>
  );
}
