"use client";

import type { MarketingNavSection } from "./navLinks";

export function NavDropdown({ section }: { section: MarketingNavSection }) {
  return (
    <a
      href={section.href}
      className="flex items-center gap-1.5 text-[16px] md:text-[14px] font-medium text-[#FFFFFF] hover:text-[#FFFFFF]"
    >
      {section.label}
    </a>
  );
}
