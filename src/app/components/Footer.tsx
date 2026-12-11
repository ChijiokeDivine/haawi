import Image from "next/image";
import Link from "next/link";
import { useSyncExternalStore } from "react";

// Every link points at a section on the page, a live API route, or the
// QDay Aevum testnet. No dead marketing routes.

const FOOTER_COLUMNS = [
  {
    title: "Product",
    links: [
      { label: "How it works", href: "#how" },
      { label: "Ways to give", href: "#nonprofits" },
      { label: "Questions", href: "#faq" },
    ],
  },
  {
    title: "Developers",
    links: [
      { label: "API reference", href: "/api/openapi" },
      { label: "Network config", href: "/api/config" },
      { label: "API health", href: "/api/health" },
    ],
  },
  {
    title: "Network",
    links: [
      { label: "Aevum explorer", href: "https://explorer-test.qday.info" },
      { label: "Testnet faucet", href: "https://faucet.qday.info" },
      { label: "Contact", href: "mailto:hello@haawi.xyz" },
    ],
  },
];

export function Footer() {
  // Client-only value: null during SSR, current year after hydration.
  const year = useSyncExternalStore(
    () => () => {},
    () => new Date().getFullYear(),
    () => null,
  );
  return (
    <footer className="relative w-full overflow-hidden bg-[#000000]">
      <div className="relative z-10 mx-auto max-w-7xl px-6 sm:px-10 md:px-16">
        <div className="flex flex-col gap-6 border-b border-white/10 py-16 sm:py-20 md:flex-row md:items-center md:justify-between">
          <h2 className="max-w-xl text-3xl font-normal tracking-tight text-white sm:text-4xl md:text-5xl">
            Ready to give without a middleman?
          </h2>
          <a
            href="/dashboard"
            className="group hidden w-fit shrink-0 items-center gap-2 rounded-md bg-[#2A5CE6] px-6 py-3.5 text-sm font-semibold text-[#ffffff] transition-colors hover:bg-[#2450d1]/90 sm:text-base md:inline-flex"
          >
            See how it works
          </a>
        </div>

        <div className="grid grid-cols-2 gap-10 py-14 sm:grid-cols-3 sm:py-16 lg:grid-cols-4 lg:gap-8">
          <div className="col-span-2 flex flex-col gap-4 sm:col-span-3 lg:col-span-1">
            <Link href="/" className="flex w-fit items-center gap-2.5">
              <Image
                src="/haawi.png"
                alt=""
                width={90}
                height={30}
                className="h-[30px] w-[90px] "
              />
             
            </Link>
          </div>

          {FOOTER_COLUMNS.map(({ title, links }) => (
            <div key={title} className="flex flex-col gap-4">
              <h3 className="text-sm font-semibold text-white">{title}</h3>
              <ul className="flex flex-col gap-3">
                {links.map(({ label, href }) => {
                  const external = href.startsWith("http");
                  return (
                    <li key={label}>
                      <a
                        href={href}
                        target={external ? "_blank" : undefined}
                        rel={external ? "noreferrer" : undefined}
                        className="text-sm text-white/50 transition-colors hover:text-white"
                      >
                        {label}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-4 border-t border-white/10 py-8 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-1">
              <p className="text-sm text-white/40">
                © {year ?? 2026} Haawi. All rights reserved.
              </p>
              <p className="text-xs text-white/30">
                Running on the QDay Aevum testnet. tUSD8 has no real-world value.
              </p>
            </div>
        </div>
      </div>

      <div className="pointer-events-none relative select-none overflow-hidden">
        <p className="-mb-[4vw] pb-12 text-center text-[20vw] font-bold leading-none tracking-tight text-white/[0.18] sm:-mb-[3vw] sm:text-[16vw]">
          Haawi
        </p>
      </div>
    </footer>
  );
}
