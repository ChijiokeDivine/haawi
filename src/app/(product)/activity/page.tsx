import type { Metadata } from "next";
import { ActivityPage } from "../_components/pages/activity";

export const metadata: Metadata = {
  title: "Activity",
  description:
    "A readable audit ledger of every grant, status, and transaction from your giving fund.",
};

export default function ActivityRoute() {
  return <ActivityPage />;
}
