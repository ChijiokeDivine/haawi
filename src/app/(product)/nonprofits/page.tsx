import type { Metadata } from "next";
import { NonprofitsPage } from "../_components/pages/nonprofits";

export const metadata: Metadata = {
  title: "Nonprofits",
  description:
    "Browse the permissionless Haawi nonprofit registry, verify a cause, and grant directly onchain.",
};

export default function NonprofitsRoute() {
  return <NonprofitsPage />;
}
