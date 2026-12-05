import type { Metadata } from "next";
import { OverviewPage } from "../_components/pages/overview";

export const metadata: Metadata = {
  title: "Overview",
  description:
    "Your giving fund at a glance: balance, grants, causes supported, and network status.",
};

export default function DashboardPage() {
  return <OverviewPage />;
}
