"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, useSyncExternalStore, useRef, useEffect } from "react";
import Lenis from "lenis";
import { Header } from "./components/Header";
import { Footer } from "./components/Footer";

function useIsClient() {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

export default function Home() {
  const mounted = useIsClient();


  const [tooltipOpen, setTooltipOpen] = useState(false);
  const [secondTooltipOpen, setSecondTooltipOpen] = useState(false);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const secondTooltipRef = useRef<HTMLDivElement>(null);

  // Smooth scroll (Lenis), synced with GSAP ScrollTrigger
  useEffect(() => {
    let lenis: Lenis | undefined;
    let removeTicker: (() => void) | undefined;

    const init = async () => {
      if (typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches) {
        return;
      }

      const { default: gsap } = await import("gsap");
      const { ScrollTrigger } = await import("gsap/ScrollTrigger");
      gsap.registerPlugin(ScrollTrigger);

      lenis = new Lenis({
        duration: 1.2,           // higher = smoother/slower, try 1.0-1.6
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
        touchMultiplier: 1.5,
      });

      // Keep ScrollTrigger in sync with Lenis's virtual scroll position
      lenis.on("scroll", ScrollTrigger.update);

      // Drive both Lenis and GSAP off the same ticker instead of each other's rAF
      const tick = (time: number) => lenis?.raf(time * 1000);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);
      removeTicker = () => gsap.ticker.remove(tick);
    };

    init();

    return () => {
      removeTicker?.();
      lenis?.destroy();
    };
  }, []);

    // Close tooltips when clicking outside
    useEffect(() => {
      const handleClickOutside = (event: MouseEvent) => {
        if (tooltipRef.current && !tooltipRef.current.contains(event.target as Node)) {
          setTooltipOpen(false);
        }
        if (secondTooltipRef.current && !secondTooltipRef.current.contains(event.target as Node)) {
          setSecondTooltipOpen(false);
        }
      };

      if (tooltipOpen || secondTooltipOpen) {
        document.addEventListener('mousedown', handleClickOutside);
      }

      return () => {
        document.removeEventListener('mousedown', handleClickOutside);
      };
    }, [tooltipOpen, secondTooltipOpen]);





  const faqData = {
    title: "Questions donors ask Haawi.",
    content: [
      { question: "So what exactly is Haawi?", answer: "Haawi is a self-custodial personal giving fund on QDay Aevum. You open a fund, deposit tUSD8, and send grants to nonprofits. Your wallet signs every grant, and the contract holds the money - no custodian, no approval queue, and no middleman." },
      { question: "Do I need to understand crypto to use this?", answer: "No. If you can use a wallet, you can use Haawi. Open a fund, deposit tUSD8, and sign a grant. There is no sign-up form, no email check, and no card on file - your wallet is the account. No username or password. No fuss." },
      { question: "What is a tUSD8, and why does Haawi use it?", answer: "tUSD8 is a test stablecoin on QDay Aevum, pegged to the US dollar and issued with six decimals. Haawi uses it because grant amounts stay stable and settle in seconds. Every deposit, grant, and withdrawal is denominated in tUSD8. No bank is needed." },
      { question: "How fast do grants really settle out?", answer: "In seconds. A signed grant settles in the next block - not the one to three business days of a bank transfer or the T+2 wait on cards. Even at 2 a.m." },
      { question: "Will Haawi ever freeze my fund?", answer: "Never. Your tUSD8 sits in your own GivingFund contract, not in a Haawi wallet. You can withdraw ungranted money at any time, and the contract has no owner, no pause switch, and no upgrade key. Not even Haawi." },
      { question: "Can I send aid from anywhere in the world?", answer: "Yes. Anyone with a wallet can open a fund and grant tUSD8 to a registered nonprofit. Nonprofits register from anywhere, and payouts can go to a separate treasury wallet - no bank account or local entity needed. Anyone at all." },
      { question: "How does the giving fund work?", answer: "Each donor gets one GivingFund contract that holds tUSD8 and records grants by nonprofit. Nonprofits live in a shared registry, so one cause can receive grants from many funds. You can open more than one fund for different giving plans. The chain is the ledger." },
      { question: "Can I set up my recurring grants through Haawi?", answer: "Not yet. Right now you create and sign each grant, and Haawi can relay it so you need no tQDAY for gas. Recurring grants and multiple advisors are next up on our roadmap." },
      { question: "What happens to money I'm not using right away?", answer: "It stays in your fund and remains yours to withdraw when you want. There are no holding periods or platform locks. Leave it ready for the next grant, move it to a new fund, or take it back to your wallet. No one can ever freeze it." },
      { question: "Do I need a nonprofit to sign up, or can any donor use Haawi as well?", answer: "Anyone can open a fund - individuals, families or groups. Nonprofits register separately in the open registry. You need no company or charity status to give, and no one approves who gets paid." },
      { question: "How does the nonprofit registry work?", answer: "It is open to anyone. A nonprofit calls the registry with its metadata hash and the record is live immediately. There is no review, no waiting list, and no platform approval - anyone can verify it onchain." },
      { question: "What does it cost to give onchain?", answer: "Haawi takes no fee. You pay network gas when you deposit, withdraw, or submit a grant yourself. The optional relayer covers gas for signed grants. No subscription, no custody fee, and no cut of the grant. No minimum or monthly plan." },
      { question: "Can I turn my tUSD8 back into regular cash?", answer: "Yes. Withdraw any tUSD8 you have not granted back into your wallet. Once granted, the money belongs to the nonprofit." },
      { question: "What if the grant fails or goes to the wrong place?", answer: "Each grant carries a unique id, a nonce, and a deadline, so a replay or expired signature is rejected. If the transaction fails, the money stays in your fund and the API marks it failed. Every attempt is indexed and fully auditable onchain." },
      { question: "Is Haawi available on my mobile?", answer: "Haawi is backend-first. The API and the OpenAPI document are ready for any web or mobile client, and the contracts work with every wallet on QDay Aevum." }
    ]
  };

  return (
    <>
    <div className={`min-h-screen bg-white ${mounted ? "ready" : ""}`}>
      {/* Header + Hero shared background wrapper */}
      <div className="relative overflow-hidden">
        {/* Shared background image */}
        <Image
          src="/hero-bgg.webp"
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover"
        />
        {/* Overlay */}
        <div className="absolute inset-0 bg-black/20" />

        <Header />

        {/* Hero section with background image */}
        <section className="relative"  >

          <div className="mx-auto flex min-h-[80vh] max-w-[1600px] flex-col items-center justify-center px-4 py-16 text-center sm:px-6 md:min-h-[90vh] md:py-20">
            <h1 className="text-[40px] anim-h1 font-normal leading-[1.05] text-[#FFFFFF] sm:text-[60px] md:text-[65px] lg:text-[65px] xl:text-[70px] ">
              Give to causes
              <span className="inline max-[349px]:inline">&nbsp;</span>
              <br className="block max-[349px]:hidden" />
              you trust

             
            </h1>
            

            <p className="mt-9 anim-p max-w-[540px] text-[16px] text-[#FFFFFF] md:text-[15px]">
              Your own giving fund. Deposit tUSD8, pick any nonprofit, and sign every grant right from your wallet. 
            </p>
            <Link
              href="/dashboard"
              aria-label="Open the Haawi dashboard"
              className="mt-10 w-full max-w-[900px] anim-cta"
            >
              <Image
                src="/dashboard-img.png"
                alt="Haawi dashboard showing a giving fund and recent grants"
                width={2560}
                height={1600}
                priority
                sizes="(min-width: 1100px) 1000px, 100vw"
                className="h-auto w-full rounded-xl shadow-[0_26px_80px_-24px_rgba(0,0,0,0.7)]"
              />
            </Link>
          </div>
        </section>
      </div>
            <section id="nonprofits" className="w-full bg-white py-28 px-6 md:py-[180px] ">
        <div className="mx-auto max-w-7xl text-center">
          <h2 className="text-3xl md:text-6xl font-normal text-neutral-900 tracking-tight text-center ">
            <span className="max-[362px]:hidden">No middlemen.</span> Every way you{" "}
            <span className="inline-flex items-center gap-2 whitespace-nowrap align-middle">
              give money
              <Image
                src="/send.png"
                alt="A grant leaving your giving fund"
                width={100}
                height={100}
                className="inline-block h-8 md:h-16 w-auto align-middle"
              />
            </span>
          </h2>
          <p className="mx-auto mt-6 max-w-2xl text-sm md:text-lg text-neutral-500 leading-relaxed">
            One fund you control, an open, nonprofit registry, and a public record of every grant you make.
          </p>
    

          <div className="mt-16 grid grid-cols-1 gap-8 md:grid-cols-2">
            {/* Column 1: Send + Pay bills */}
            <div className="flex flex-col gap-8">
              <div className="flex min-h-[380px] md:min-h-[425px] flex-col rounded-2xl bg-sky-100 py-8 px-10 text-left">
                <p className="text-xl text-neutral-800">
                  Direct grants to any cause.
                </p>
                <div className="relative mt-auto aspect-[4/3] w-full overflow-hidden rounded-lg  flex items-center justify-center">
                  <Image
                  fill
                    sizes="(min-width: 768px) 50vw, 100vw"
                    src="/pay1.png"
                    alt="A grant leaving your giving fund"
                    className="h-3/4 w-3/4 object-contain"
                  />
                </div>
              </div>


            </div>

            {/* Column 2: Receive (image) + Pay your team */}
            <div className="flex flex-col gap-8">
        

              <div className="flex min-h-[380px] md:min-h-[425px] flex-col rounded-2xl bg-violet-100 py-8 px-10 text-left">
                <p className="text-xl text-neutral-800">
                  Fund any nonprofit, anywhere
                </p>
                <div className="relative mt-auto aspect-[4/3]  w-full overflow-hidden rounded-lg flex items-center justify-center">
                  <Image
                  fill
                    sizes="(min-width: 768px) 50vw, 100vw"
                    src="/3d.webp"
                    alt="Funding a cause"
                    className="h-3/4 w-3/4 object-contain"
                  />
                </div>
              </div>


              
            </div>


          </div>
        </div>
      </section>
      <section id="custody" className="relative w-full min-h-[70vh] md:min-h-[85vh] overflow-hidden bg-[#2a5ce6]">
      

        {/* Content */}
        <div className="relative z-10 flex flex-col md:flex-row justify-between h-full min-h-[500px] md:min-h-[650px] px-6 sm:px-10 md:px-16 py-20 md:py-20">
          {/* Left: Text */}
          <div className="flex flex-col justify-between md:w-1/2">
            {/* Heading */}
            <div>
              <h1 className="text-white pt-12 sm:pt-16 md:pt-20 font-normal text-3xl sm:text-5xl md:text-6xl lg:text-6xl tracking-tight leading-tight">
                Platforms hold keys.
              </h1>
              <div className="flex items-center gap-2 sm:gap-3 mt-1 sm:mt-2">
                <h1 className="text-emerald-300 font-normal text-3xl sm:text-5xl md:text-6xl lg:text-6xl tracking-tight leading-tight">
                  We don&apos;t.
                </h1>
              
              </div>
            </div>

            {/* Footer text */}
            <p className="max-w-md sm:max-w-lg text-sm sm:text-base text-white/70 leading-relaxed mt-10 md:mt-0">
              <span className="text-white font-medium">
                No approval queue. No &quot;wait for the board.&quot;
              </span>{" "}
              You sign every grant when you want to - nights, weekends, holidays, all the same.
            </p>
          </div>

          {/* Right: Image */}
          <div className="mt-12 md:mt-0 md:w-1/2  flex items-center justify-center">
            <Image
              src="/money.png"
              alt="Your fund, held in your own wallet"
              width={600}
              height={600}
              className="w-3/4 sm:w-1/2 md:w-full max-w-[200px] sm:max-w-[250px] md:max-w-md h-auto"
            />
          </div>
        </div>

        
      </section>

      <section id="how" className="w-full bg-[#1B1B1B] py-20 sm:py-20 lg:py-28 px-4 sm:px-6 lg:px-8 ">
        <div className="mx-auto max-w-6xl">
          {/* Heading */}
          <div className="text-center mb-10 sm:mb-14 lg:mb-16 pt-12 sm:pt-16 md:pt-20">
            <h2 className="text-white font-normal tracking-tight text-3xl md:text-6xl leading-[1.1]">
              Grantmaking, minus the middleman.
            
            </h2>
            <p className="mt-6 text-gray-400 text-sm md:text-base max-w-2xl mx-auto leading-relaxed">
              Open a fund, deposit tUSD8, and sign a grant to any nonprofit. The chain is your public record.
            </p>
          </div>

          {/* Image cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            {/* Give without any middleman. */}
            <div className="relative rounded-lg overflow-hidden aspect-[4/5] sm:aspect-[3/4] group">
              <Image
              fill
                sizes="(min-width: 640px) 50vw, 100vw"
                src="/image24.webp"
                alt="Give without any middleman."
                className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
              <div className="absolute bottom-0 left-0 p-5 sm:p-6 lg:p-8">
                <h3 className="text-white text-xl sm:text-2xl font-medium">
                  Give without any middleman.
                </h3>
                <div ref={secondTooltipRef} className="relative inline-block">
                  <button 
                    className="mt-1 text-gray-300 text-sm sm:text-base underline underline-offset-4 decoration-gray-500 hover:text-white transition-colors relative"
                    onClick={() => setSecondTooltipOpen(!secondTooltipOpen)}
                  >
                    Why Haawi?
                  </button>
                  {/* Tooltip */}
                  {secondTooltipOpen && (
                    <div className="absolute bottom-full left-0 mb-3 w-72 sm:w-80 bg-white rounded-lg shadow-2xl p-5 z-20">
                      <div className="absolute -bottom-2 left-4 w-4 h-4 bg-white rotate-45" />
                      <p className="text-gray-800 text-sm leading-relaxed">
                        Pick any nonprofit and sign one grant. The money moves straight from your fund to theirs in seconds. No approval queue, no platform deciding who gets paid, and a public record anyone can check.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Grant out, without the wait */}
            <div className="relative rounded-lg overflow-hidden aspect-[4/5] sm:aspect-[3/4] group">
              <Image
              fill
                sizes="(min-width: 640px) 50vw, 100vw"
                src="/ejh.webp"
                alt="Grant out, without the wait"
                className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
              <div className="absolute bottom-0 left-0 p-5 sm:p-6 lg:p-8">
                <h3 className="text-white text-xl sm:text-2xl font-medium">
                 Grant out, without the wait
                </h3>
                <div ref={tooltipRef} className="relative inline-block">
                  <button 
                    className="mt-1 text-gray-300 text-sm sm:text-base underline underline-offset-4 decoration-gray-500 hover:text-white transition-colors relative"
                    onClick={() => setTooltipOpen(!tooltipOpen)}
                  >
                    Why Haawi?
                  </button>
                  {/* Tooltip */}
                  {tooltipOpen && (
                    <div className="absolute bottom-full left-0 mb-3 w-72 sm:w-80 bg-white rounded-lg shadow-2xl p-5 z-20">
                      <div className="absolute -bottom-2 left-4 w-4 h-4 bg-white rotate-45" />
                      <p className="text-gray-800 text-sm leading-relaxed">
                        Save a grant as a template, sign it when you are ready, and let the relayer cover the gas. Every grant gets a unique id, a deadline, and a memo hash, so it cannot be replayed. You can also submit it yourself.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
      <section id="faq" className="w-full bg-white py-20 sm:py-28 px-4 sm:px-6 md:px-16">
        <div className="mx-auto max-w-4xl md:max-w-6xl">
          {/* Heading + Button */}
          <div className="flex items-center md:justify-between  mb-12 md:mb-16 gap-4">
            <h2 className="text-[#0B1E3F] font-normal text-3xl md:text-5xl tracking-tight text-center md:text-left">
              {faqData.title}
            </h2>
            <div className="hidden md:block">
              <a
                href="mailto:hello@haawi.xyz"
                className="btn-3d btn-3d--sm"
                style={{
                  '--btn-bg': '#2A5CE6',
                  '--btn-bg-hover': '#2450d1',
                  '--btn-edge': '#1A3FA8',
                  '--btn-edge-hover': '#17358f',
                  color: '#ffffff',
                } as React.CSSProperties}
              >
                Ask us anything
              </a>
            </div>
        </div>

          {/* Accordion Items */}
          <div className="space-y-4">
            {faqData.content.map((item, index) => {
              const isOpen = openFaqIndex === index;
              return (
                <div key={index} className="border-b border-gray-200 pb-4">
                  <button
                    onClick={() => setOpenFaqIndex(isOpen ? null : index)}
                    className="w-full flex items-center justify-between text-left py-3 focus:outline-none"
                  >
                    <span className="text-[#0B1E3F] font-medium text-base md:text-lg">
                      {item.question}
                    </span>
                    <svg
                      className={`w-5 h-5 text-[#0B1E3F] transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`}
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2}
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>

                  <div
                    className={`grid transition-[grid-template-rows] duration-300 ease-in-out ${
                      isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                    }`}
                  >
                    <div className="overflow-hidden">
                      <p
                        className={`text-[#7C8CA6] text-sm md:text-base leading-relaxed pt-1 pb-1 transition-all duration-300 ${
                          isOpen ? 'opacity-100 translate-y-0 delay-75' : 'opacity-0 -translate-y-1'
                        }`}
                      >
                        {item.answer}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
      <Footer />

    </div>
    </>
  );

}