import type { Metadata } from "next";
import { AppShell } from "./_components/app-shell";
import { AppProviders } from "./_components/providers";

export const metadata: Metadata = {
  title: {
    default: "App",
    template: "%s | Haawi",
  },
  description:
    "Open a self-custodial giving fund, deposit tUSD8, and grant to any registered nonprofit on QDay Aevum.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function ProductLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppProviders>
      <AppShell>{children}</AppShell>
    </AppProviders>
  );
}
