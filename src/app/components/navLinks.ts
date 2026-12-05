// Public marketing navigation for the Haawi landing page.
export interface MarketingNavSection {
  key: "how" | "nonprofits" | "faq";
  label: string;
  href: string;
}

export const MARKETING_NAV: MarketingNavSection[] = [
  { key: "how", label: "How it works", href: "#how" },
  { key: "nonprofits", label: "Ways to give", href: "#nonprofits" },
  { key: "faq", label: "Questions", href: "#faq" },
];
