import type { Metadata } from "next";
import { DevelopersPage } from "../_components/pages/developers";

export const metadata: Metadata = {
  title: "Developers",
  description:
    "Haawi API health, contract configuration, EIP-712 domain, and ready-to-run endpoint examples.",
};

export default function DevelopersRoute() {
  return <DevelopersPage />;
}
