"use client";

import {
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  Inbox,
  Info,
  Loader2,
  Search,
  X,
} from "lucide-react";
import { cn, avatarColor, initials, shortAddress } from "../_lib/format";
import { useCopy, useLockBody, useMounted } from "../_lib/hooks";

/* -------------------------------------------------------------------------- */
/* Buttons                                                                    */
/* -------------------------------------------------------------------------- */

type ButtonVariant =
  | "primary"
  | "secondary"
  | "ghost"
  | "dark"
  | "danger"
  | "soft";
type ButtonSize = "sm" | "md" | "lg" | "icon" | "icon-sm";

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "bg-[#2a5ce6] text-white shadow-[0_1px_2px_rgba(11,30,63,0.18),inset_0_1px_0_rgba(255,255,255,0.16)] hover:bg-[#2450d1] active:bg-[#1f46bd]",
  secondary:
    "border border-line bg-white text-ink shadow-[0_1px_2px_rgba(11,30,63,0.05)] hover:border-[#cfd8ea] hover:bg-surface-3 active:bg-surface-2",
  ghost: "text-ink-soft hover:bg-surface-2 hover:text-ink active:bg-[#e9edf4]",
  dark:
    "bg-[#0b1e3f] text-white shadow-[0_1px_2px_rgba(11,30,63,0.2)] hover:bg-[#173363] active:bg-[#0a1a35]",
  danger:
    "bg-rose-600 text-white shadow-[0_1px_2px_rgba(190,18,60,0.2)] hover:bg-rose-700 active:bg-rose-800",
  soft: "bg-[#eef2ff] text-[#2a5ce6] hover:bg-[#e3eaff] active:bg-[#d8e1ff]",
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: "h-8 gap-1.5 px-3 text-[12.5px] rounded-[6px]",
  md: "h-10 gap-2 px-4 text-[13px] rounded-[6px]",
  lg: "h-11 gap-2 px-5 text-[13.5px] rounded-[11px]",
  icon: "size-10 rounded-[6px]",
  "icon-sm": "size-8 rounded-[8px]",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  className,
  children,
  disabled,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(
        "inline-flex shrink-0 items-center justify-center font-semibold transition-colors duration-150 focus-ring disabled:cursor-not-allowed disabled:opacity-55",
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        className
      )}
      {...props}
    >
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function ButtonLink({
  href,
  variant = "primary",
  size = "md",
  className,
  children,
  external,
  onClick,
}: {
  href: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  children: ReactNode;
  external?: boolean;
  onClick?: () => void;
}) {
  const classes = cn(
    "inline-flex shrink-0 items-center justify-center font-semibold transition-colors duration-150 focus-ring",
    BUTTON_VARIANTS[variant],
    BUTTON_SIZES[size],
    className
  );
  if (external) {
    return (
      <a href={href} target="_blank" rel="noreferrer" className={classes} onClick={onClick}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={classes} onClick={onClick}>
      {children}
    </Link>
  );
}

/* -------------------------------------------------------------------------- */
/* Surfaces                                                                   */
/* -------------------------------------------------------------------------- */

export function Card({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-[0.35rem] border border-line bg-white shadow-[0_1px_2px_rgba(11,30,63,0.035)]",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  description,
  action,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4",
        className
      )}
    >
      <div className="min-w-0">
        <h3 className="text-[13.5px] font-semibold text-ink">{title}</h3>
        {description && (
          <p className="mt-0.5 text-[12px] leading-5 text-muted">{description}</p>
        )}
      </div>
      {action}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Badges & avatars                                                           */
/* -------------------------------------------------------------------------- */

export type BadgeTone =
  | "green"
  | "blue"
  | "amber"
  | "red"
  | "slate"
  | "brand"
  | "violet";

const BADGE_TONES: Record<BadgeTone, string> = {
  green: "bg-emerald-50 text-emerald-700 ring-emerald-600/15",
  blue: "bg-sky-50 text-sky-700 ring-sky-600/15",
  amber: "bg-amber-50 text-amber-700 ring-amber-600/15",
  red: "bg-rose-50 text-rose-700 ring-rose-600/15",
  slate: "bg-slate-100 text-slate-600 ring-slate-500/15",
  brand: "bg-[#eef2ff] text-[#2a5ce6] ring-[#2a5ce6]/15",
  violet: "bg-violet-50 text-violet-700 ring-violet-600/15",
};

export function Badge({
  tone = "slate",
  className,
  children,
  dot,
}: {
  tone?: BadgeTone;
  className?: string;
  children: ReactNode;
  dot?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold leading-5 ring-1 ring-inset",
        BADGE_TONES[tone],
        className
      )}
    >
      {dot && <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />}
      {children}
    </span>
  );
}

export function Avatar({
  name,
  seed,
  size = "md",
  className,
}: {
  name: string;
  seed?: string;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
}) {
  const colors = avatarColor(seed ?? name);
  const sizes = {
    sm: "size-8 text-[11px] rounded-[6px]",
    md: "size-10 text-[12px] rounded-[11px]",
    lg: "size-12 text-[14px] rounded-[13px]",
    xl: "size-16 text-[19px] rounded-[16px]",
  };
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center font-bold tracking-tight",
        sizes[size],
        className
      )}
      style={{ backgroundColor: colors.bg, color: colors.fg }}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* Tooltip                                                                    */
/* -------------------------------------------------------------------------- */

export function Tooltip({
  label,
  children,
  side = "top",
  align = "center",
  className,
}: {
  label: ReactNode;
  children: ReactNode;
  side?: "top" | "bottom";
  align?: "center" | "right" | "left";
  className?: string;
}) {
  return (
    <span className={cn("group relative inline-flex", className)}>
      {children}
      <span
        role="tooltip"
        className={cn(
          "pointer-events-none absolute z-[90] w-max max-w-[240px] rounded-lg bg-[#0b1e3f] px-2.5 py-1.5 text-center text-[11px] font-medium leading-4 text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100",
          side === "top" ? "bottom-full mb-2" : "top-full mt-2",
          align === "center" && "left-1/2 -translate-x-1/2",
          align === "right" && "right-0",
          align === "left" && "left-0"
        )}
      >
        {label}
      </span>
    </span>
  );
}

export function InfoTip({ label }: { label: ReactNode }) {
  return (
    <Tooltip label={label}>
      <button
        type="button"
        aria-label="More information"
        className="rounded-full p-0.5 text-muted transition-colors hover:text-ink-soft focus-ring"
      >
        <Info className="size-3.5" aria-hidden="true" />
      </button>
    </Tooltip>
  );
}

/* -------------------------------------------------------------------------- */
/* Modal & drawer                                                             */
/* -------------------------------------------------------------------------- */

function useDialog(open: boolean, onClose: () => void) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  useLockBody(open);

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const frame = requestAnimationFrame(() => {
      const panel = panelRef.current;
      if (!panel) return;
      const focusable = panel.querySelector<HTMLElement>(
        'button:not([disabled]),[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'
      );
      (focusable ?? panel).focus();
    });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const panel = panelRef.current;
      if (!panel) return;
      const nodes = Array.from(
        panel.querySelectorAll<HTMLElement>(
          'button:not([disabled]),[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'
        )
      ).filter((node) => node.offsetParent !== null);
      if (nodes.length === 0) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("keydown", onKeyDown);
      previous?.focus?.();
    };
    // Intentionally keyed only on `open`: callers pass a fresh `onClose`
    // closure on every render, and re-running this effect steals focus from
    // the focused input mid-typing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return panelRef;
}

const MODAL_SIZES = {
  sm: "sm:max-w-[420px]",
  md: "sm:max-w-[560px]",
  lg: "sm:max-w-[720px]",
  xl: "sm:max-w-[920px]",
};

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = "md",
  hideClose = false,
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: keyof typeof MODAL_SIZES;
  hideClose?: boolean;
}) {
  const mounted = useMounted();
  const panelRef = useDialog(open, onClose);
  if (!mounted || !open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-5">
      <div
        className="absolute inset-0 bg-[#06122b]/45 backdrop-blur-[3px] animate-fade-in"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === "string" ? title : undefined}
        tabIndex={-1}
        className={cn(
          "relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-[13px] border border-white/60 bg-white shadow-[0_30px_80px_-20px_rgba(6,18,43,0.5)] animate-sheet-in sm:rounded-[20px] sm:animate-scale-in",
          MODAL_SIZES[size]
        )}
      >
        {(title || !hideClose) && (
          <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
            <div className="min-w-0">
              {title && (
                <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
                  {title}
                </h2>
              )}
              {description && (
                <p className="mt-1 text-[12.5px] leading-5 text-muted">{description}</p>
              )}
            </div>
            {!hideClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close dialog"
                className="-mr-1 shrink-0 rounded-lg p-1.5 text-muted transition-colors hover:bg-surface-2 hover:text-ink focus-ring"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
        <div className="scrollbar-slim min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          {children}
        </div>
        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-surface-3/60 px-5 py-3.5 sm:px-6">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

export function Drawer({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  width = "md",
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  width?: "sm" | "md" | "lg";
}) {
  const mounted = useMounted();
  const panelRef = useDialog(open, onClose);
  if (!mounted || !open) return null;
  const widths = { sm: "sm:max-w-[420px]", md: "sm:max-w-[520px]", lg: "sm:max-w-[640px]" };

  return createPortal(
    <div className="fixed inset-0 z-[100]">
      <div
        className="absolute inset-0 bg-[#06122b]/40 backdrop-blur-[2px] animate-fade-in"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === "string" ? title : undefined}
        tabIndex={-1}
        className={cn(
          "absolute inset-y-0 right-0 flex w-full flex-col border-l border-line bg-white shadow-[-24px_0_60px_-30px_rgba(6,18,43,0.4)] animate-slide-in-right",
          widths[width]
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
          <div className="min-w-0">
            {title && (
              <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
                {title}
              </h2>
            )}
            {description && (
              <p className="mt-1 text-[12.5px] leading-5 text-muted">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="-mr-1 shrink-0 rounded-lg p-1.5 text-muted transition-colors hover:bg-surface-2 hover:text-ink focus-ring"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
        <div className="scrollbar-slim min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          {children}
        </div>
        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-surface-3/60 px-5 py-3.5 sm:px-6">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

/* -------------------------------------------------------------------------- */
/* Form controls                                                              */
/* -------------------------------------------------------------------------- */

const CONTROL =
  "w-full rounded-[6px] border border-line bg-white text-[13px] text-ink placeholder:text-[#9aa7bd] transition-colors focus:border-[#2a5ce6] focus:outline-none focus:ring-4 focus:ring-[#2a5ce6]/10 disabled:cursor-not-allowed disabled:bg-surface-2 disabled:text-muted";

export function Field({
  label,
  hint,
  error,
  required,
  htmlFor,
  children,
  className,
  info,
}: {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  htmlFor?: string;
  children: ReactNode;
  className?: string;
  info?: ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div className="flex items-center gap-1.5">
        <label
          htmlFor={htmlFor}
          className="text-[12px] font-semibold text-ink-soft"
        >
          {label}
          {required && <span className="ml-0.5 text-rose-500">*</span>}
        </label>
        {info && <InfoTip label={info} />}
      </div>
      {children}
      {error ? (
        <p className="flex items-center gap-1 text-[11.5px] font-medium text-rose-600">
          <AlertCircle className="size-3.5" aria-hidden="true" />
          {error}
        </p>
      ) : (
        hint && <p className="text-[11.5px] leading-4 text-muted">{hint}</p>
      )}
    </div>
  );
}

export function Input({
  className,
  leading,
  trailing,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {
  leading?: ReactNode;
  trailing?: ReactNode;
}) {
  if (leading || trailing) {
    return (
      <div className="relative">
        {leading && (
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
            {leading}
          </span>
        )}
        <input
          className={cn(
            CONTROL,
            "h-10 px-3",
            Boolean(leading) && "pl-9",
            Boolean(trailing) && "pr-20",
            className
          )}
          {...props}
        />
        {trailing && (
          <span className="absolute right-2 top-1/2 -translate-y-1/2">{trailing}</span>
        )}
      </div>
    );
  }
  return <input className={cn(CONTROL, "h-10 px-3", className)} {...props} />;
}

export function Textarea({
  className,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(CONTROL, "min-h-[88px] resize-y px-3 py-2.5 leading-5", className)}
      {...props}
    />
  );
}

export function Select({
  className,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative">
      <select
        className={cn(CONTROL, "h-10 appearance-none pl-3 pr-9", className)}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted"
        aria-hidden="true"
      />
    </div>
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder = "Search…",
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <Input
      type="search"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      aria-label={placeholder}
      leading={<Search className="size-4" aria-hidden="true" />}
      className={className}
    />
  );
}

export function Switch({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
}) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <label htmlFor={id} className="text-[13px] font-semibold text-ink">
          {label}
        </label>
        {description && (
          <p className="mt-0.5 text-[12px] leading-5 text-muted">{description}</p>
        )}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors focus-ring",
          checked ? "bg-[#2a5ce6]" : "bg-[#d5dbe8]"
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 size-5 rounded-full bg-white shadow-sm transition-transform",
            checked ? "translate-x-[22px]" : "translate-x-0.5"
          )}
        />
      </button>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Tabs                                                                       */
/* -------------------------------------------------------------------------- */

export function Tabs<T extends string>({
  items,
  value,
  onChange,
  variant = "pills",
  className,
}: {
  items: Array<{ value: T; label: string; count?: number }>;
  value: T;
  onChange: (value: T) => void;
  variant?: "pills" | "underline";
  className?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label="View"
      className={cn(
        "scrollbar-none flex items-center gap-1 overflow-x-auto",
        variant === "pills" && "rounded-lg border border-line bg-surface-3 p-1",
        variant === "underline" && "border-b border-line",
        className
      )}
    >
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(item.value)}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[12.5px] font-semibold transition-colors focus-ring",
              variant === "pills"
                ? cn(
                    "rounded-[6px] px-3 py-1.5",
                    active
                      ? "bg-white text-ink shadow-[0_1px_2px_rgba(11,30,63,0.08)]"
                      : "text-muted hover:text-ink-soft"
                  )
                : cn(
                    "-mb-px border-b-2 px-3 py-2.5",
                    active
                      ? "border-[#2a5ce6] text-[#2a5ce6]"
                      : "border-transparent text-muted hover:text-ink-soft"
                  )
            )}
          >
            {item.label}
            {typeof item.count === "number" && (
              <span
                className={cn(
                  "rounded-full px-1.5 py-px text-[10px] font-bold tabular",
                  active ? "bg-[#eef2ff] text-[#2a5ce6]" : "bg-surface-2 text-muted"
                )}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Feedback states                                                            */
/* -------------------------------------------------------------------------- */

export function Spinner({ className }: { className?: string }) {
  return (
    <Loader2
      className={cn("size-4 animate-spin text-[#2a5ce6]", className)}
      aria-hidden="true"
    />
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton rounded-lg", className)} />;
}

export function SkeletonRows({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3 p-5">
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="flex items-center gap-3">
          <Skeleton className="size-9 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3 w-2/5" />
            <Skeleton className="h-3 w-1/4" />
          </div>
          <Skeleton className="h-6 w-16" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
  compact = false,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center",
        compact ? "px-5 py-10" : "px-6 py-14",
        className
      )}
    >
      <div className="mb-3 flex size-11 items-center justify-center rounded-2xl bg-surface-2 text-[#6d7c96]">
        {icon ?? <Inbox className="size-5" aria-hidden="true" />}
      </div>
      <h3 className="text-[13.5px] font-semibold text-ink">{title}</h3>
      {description && (
        <p className="mt-1 max-w-[340px] text-[12.5px] leading-5 text-muted">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
  className,
  compact,
}: {
  message: string;
  onRetry?: () => void;
  className?: string;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center",
        compact ? "px-5 py-8" : "px-6 py-12",
        className
      )}
    >
      <div className="mb-3 flex size-11 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
        <AlertCircle className="size-5" aria-hidden="true" />
      </div>
      <h3 className="text-[13.5px] font-semibold text-ink">Could not load this data</h3>
      <p className="mt-1 max-w-[380px] text-[12.5px] leading-5 text-muted">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" className="mt-4" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Address & copy                                                             */
/* -------------------------------------------------------------------------- */

export function CopyButton({
  value,
  label = "Copy",
  size = "icon-sm",
  variant = "ghost",
  className,
}: {
  value: string;
  label?: string;
  size?: ButtonSize;
  variant?: ButtonVariant;
  className?: string;
}) {
  const { copied, copy } = useCopy();
  return (
    <Tooltip label={copied ? "Copied" : label} align="right">
      <Button
        variant={variant}
        size={size}
        className={className}
        onClick={() => void copy(value)}
        aria-label={copied ? "Copied" : label}
      >
        {copied ? (
          <Check className="size-3.5 text-emerald-600" aria-hidden="true" />
        ) : (
          <Copy className="size-3.5" aria-hidden="true" />
        )}
        {size !== "icon" && size !== "icon-sm" && <span>{copied ? "Copied" : label}</span>}
      </Button>
    </Tooltip>
  );
}

export function AddressChip({
  address,
  label,
  chars = 4,
  explorerUrl,
  className,
}: {
  address: string;
  label?: string;
  chars?: number;
  explorerUrl?: string | null;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1.5 rounded-lg border border-line bg-white px-2 py-1 font-mono text-[11.5px] text-ink-soft",
        className
      )}
    >
      {label && (
        <span className="font-sans font-semibold text-ink">{label}</span>
      )}
      <span className="truncate" title={address}>
        {shortAddress(address, chars)}
      </span>
      <CopyButton value={address} label="Copy address" />
      {explorerUrl && (
        <a
          href={explorerUrl}
          target="_blank"
          rel="noreferrer"
          aria-label="View on explorer"
          className="rounded p-1 text-muted transition-colors hover:text-[#2a5ce6] focus-ring"
        >
          <ExternalLink className="size-3.5" aria-hidden="true" />
        </a>
      )}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* Misc                                                                       */
/* -------------------------------------------------------------------------- */

export function Progress({
  value,
  className,
  tone = "brand",
}: {
  value: number;
  className?: string;
  tone?: "brand" | "green" | "amber";
}) {
  const tones = {
    brand: "bg-[#2a5ce6]",
    green: "bg-emerald-500",
    amber: "bg-amber-500",
  };
  return (
    <div
      className={cn("h-1.5 w-full overflow-hidden rounded-full bg-[#e9edf4]", className)}
      role="progressbar"
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={cn("h-full rounded-full transition-[width] duration-500", tones[tone])}
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </div>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-[5px] border border-line bg-white px-1 font-sans text-[10.5px] font-semibold text-muted shadow-[0_1px_0_rgba(11,30,63,0.06)]">
      {children}
    </kbd>
  );
}

export function InlineLink({
  href,
  external,
  children,
  className,
}: {
  href: string;
  external?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const classes = cn(
    "inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#2a5ce6] hover:text-[#1a3fa8]",
    className
  );
  if (external) {
    return (
      <a href={href} target="_blank" rel="noreferrer" className={classes}>
        {children}
        <ArrowUpRight className="size-3.5" aria-hidden="true" />
      </a>
    );
  }
  return (
    <Link href={href} className={classes}>
      {children}
    </Link>
  );
}

export function KeyValueRow({
  label,
  mono,
  children,
  className,
}: {
  label: string;
  mono?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 border-b border-line py-2.5 last:border-0",
        className
      )}
    >
      <span className="shrink-0 text-[11.5px] text-muted">{label}</span>
      <span
        className={cn(
          "flex min-w-0 items-center justify-end gap-1 break-all text-right text-[11.5px] font-medium text-ink",
          mono && "font-mono text-[10.5px]"
        )}
      >
        {children}
      </span>
    </div>
  );
}
