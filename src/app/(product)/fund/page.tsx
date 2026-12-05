import type { Metadata } from "next";
import { FundPage } from "../_components/pages/fund";

export const metadata: Metadata = {
  title: "Giving fund",
  description:
    "Open, fund, and withdraw from your self-custodial Haawi giving fund on QDay Aevum.",
};

export default function FundRoute() {
  return <FundPage />;
}
