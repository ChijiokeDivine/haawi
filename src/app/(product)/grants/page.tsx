import type { Metadata } from "next";
import { GrantsPage } from "../_components/pages/grants";

export const metadata: Metadata = {
  title: "Grants",
  description:
    "Create, sign, relay, and audit every tUSD8 grant from your giving fund.",
};

export default function GrantsRoute() {
  return <GrantsPage />;
}
