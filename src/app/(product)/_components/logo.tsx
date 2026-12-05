import Link from "next/link";

export function LogoMark({ className = "size-8" }: { className?: string }) {
  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[10px] bg-[#2a5ce6] ${className}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 64 64" className="size-[68%]" fill="none">
        <path
          d="M20 16v32M44 16v32M20 32h24"
          stroke="white"
          strokeWidth="7"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

export function Logo({ href = "/dashboard" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2.5 focus-ring rounded-lg">
   
      <span className="flex flex-col">
        <span className="text-[17px] font-bold leading-none tracking-[-0.02em] text-ink">
          Haawi
        </span>
    
      </span>
    </Link>
  );
}
