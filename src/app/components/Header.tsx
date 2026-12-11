"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { NavDropdown } from "./NavDropdown";
import { MARKETING_NAV } from "./navLinks";

export function Header() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="font-heading relative z-20 w-full">
      <div className="mx-auto flex max-w-[1920px] items-center justify-between px-4 py-6 sm:px-6 md:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <Image
            src="/haawi.png"
            alt=""
            width={90}
            height={30}
            className="h-[30px] w-[90px] rounded-[7px]"
          />
        
        </Link>

        <nav className="hidden items-center gap-10 md:flex">
          {MARKETING_NAV.map((section) => (
            <NavDropdown key={section.key} section={section} />
          ))}
        </nav>

        <div className="hidden items-center gap-8 md:flex">
          <a
            href="/api/openapi"
            className="text-[14px] font-semibold text-[#FFFFFF] hover:opacity-80"
          >
            API docs
          </a>
          <a href="/dashboard" className="btn-3d btn-3d--sm">
            Get started
          </a>
        </div>

        <button
          className="flex flex-col gap-1.5 md:hidden"
          aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
          aria-expanded={mobileMenuOpen}
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        >
          <span
            className={`h-0.5 w-6 bg-[#FFFFFF] transition-all duration-300 ${
              mobileMenuOpen ? "translate-y-2 rotate-45" : ""
            }`}
          />
          <span
            className={`h-0.5 w-6 bg-[#FFFFFF] transition-all duration-300 ${
              mobileMenuOpen ? "-translate-y-2 -rotate-45 " : ""
            }`}
          />
        </button>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 bg-white z-50 overflow-y-auto">
          <div className="max-w-[1920px] mx-auto px-4 py-6">
            <div className="flex justify-between items-center mb-8">
              <span className="flex items-center gap-2.5 text-[26px] font-bold tracking-tight text-[#0B1E3F]">
                <Image
                  src="/haawi.png"
                  alt=""
                  width={30}
                  height={30}
                  className="h-[30px] w-[30px] rounded-[7px]"
                />
              
              </span>
              <button
                className="p-2 rounded-full hover:bg-[#F2F4F8]"
                aria-label="Close menu"
                onClick={() => setMobileMenuOpen(false)}
              >
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#0B1E3F"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              </button>
            </div>

            <nav className="flex flex-col gap-6">
              {MARKETING_NAV.map((section) => (
                <a
                  key={section.key}
                  href={section.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-[16px] font-medium text-[#0B1E3F]"
                >
                  {section.label}
                </a>
              ))}
            </nav>

            <div className="mt-12 flex flex-col gap-4 items-center">
              <a
                href="/api/openapi"
                onClick={() => setMobileMenuOpen(false)}
                className="text-[16px] font-semibold text-[#2F6FF0] hover:opacity-80 text-center"
              >
                API docs
              </a>
              <a
                href="/dashboard"
                onClick={() => setMobileMenuOpen(false)}
                className="btn-3d text-center"
                style={{
                  "--btn-bg": "#2A5CE6",
                  "--btn-bg-hover": "#2450d1",
                  "--btn-edge": "#1A3FA8",
                  "--btn-edge-hover": "#17358f",
                  color: "#ffffff",
                  width: "85%",
                  padding: "16px 0 16px 0",
                } as CSSProperties}
              >
                See how it works
              </a>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
