"use client";

import {
  ArrowUpRight,
  BookOpen,
  Code2,
  Droplets,
  Mail,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { EXPLORER_URL, FAUCET_URL } from "../_lib/wallet";
import { Modal } from "./ui";

const RESOURCES = [
  {
    label: "OpenAPI document",
    description: "Every endpoint, request, and response shape.",
    href: "/api/openapi",
    icon: BookOpen,
  },
  {
    label: "API health",
    description: "Database, chain, and RPC status in JSON.",
    href: "/api/health",
    icon: Code2,
  },
  {
    label: "Aevum faucet",
    description: "Claim tQDAY for gas and tUSD8 to give.",
    href: FAUCET_URL,
    icon: Droplets,
  },
  {
    label: "Block explorer",
    description: "Verify funds, grants, and registry transactions.",
    href: EXPLORER_URL,
    icon: ArrowUpRight,
  },
];

const QUESTIONS = [
  {
    question: "Where does my money live?",
    answer:
      "In your own GivingFund contract, not in a Haawi wallet. The contract has no owner, no pause switch, and no upgrade key. You can withdraw ungranted tUSD8 at any time.",
  },
  {
    question: "Who approves a grant?",
    answer:
      "You do. Every grant is signed in your wallet. Haawi can relay the signature so you do not need gas, but it cannot change the destination, amount, or memo.",
  },
  {
    question: "Is the nonprofit list verified?",
    answer:
      "No. The registry is permissionless, so anyone can register a nonprofit and unverified or duplicate entries can appear. Verify a cause before granting.",
  },
  {
    question: "What is a relayer?",
    answer:
      "An optional service that submits your already-signed grant and pays the gas. If the relayer is unavailable or censors a grant, you can submit the same signature directly from your wallet.",
  },
  {
    question: "What is still missing?",
    answer:
      "Recurring grants and multi-advisor funds are roadmap items, not shipped features.",
  },
];

export function HelpModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Help & resources"
      description="How Haawi works, and where to verify it yourself."
      size="lg"
    >
      <div className="space-y-6">
        <div className="grid gap-2 sm:grid-cols-2">
          {RESOURCES.map((resource) => {
            const external = resource.href.startsWith("http");
            return (
              <a
                key={resource.label}
                href={resource.href}
                target={external ? "_blank" : undefined}
                rel={external ? "noreferrer" : undefined}
                className="group flex items-start gap-3 rounded-xl border border-line p-3.5 transition-colors hover:border-[#cfd8ea] hover:bg-surface-3"
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#eef2ff] text-[#2a5ce6]">
                  <resource.icon className="size-4" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="flex items-center gap-1 text-[12.5px] font-semibold text-ink">
                    {resource.label}
                    <ArrowUpRight
                      className="size-3 text-muted opacity-0 transition-opacity group-hover:opacity-100"
                      aria-hidden="true"
                    />
                  </span>
                  <span className="mt-0.5 block text-[11.5px] leading-5 text-muted">
                    {resource.description}
                  </span>
                </span>
              </a>
            );
          })}
        </div>

        <section>
          <h3 className="text-[11px] font-bold  tracking-[0.12em] text-[#94a1b8]">
            Common questions
          </h3>
          <div className="mt-2 divide-y divide-line rounded-xl border border-line">
            {QUESTIONS.map((item) => (
              <details key={item.question} className="group px-4 py-3">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[12.5px] font-semibold text-ink marker:hidden">
                  {item.question}
                  <span className="text-muted transition-transform group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mt-2 max-w-[640px] text-[12px] leading-5 text-muted">
                  {item.answer}
                </p>
              </details>
            ))}
          </div>
        </section>


      

   
      </div>
    </Modal>
  );
}
