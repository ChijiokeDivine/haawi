"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
  XCircle,
} from "lucide-react";
import { cn } from "../_lib/format";
import { useMounted } from "../_lib/hooks";

export type ToastTone = "success" | "error" | "info" | "warning";

export interface ToastInput {
  title: string;
  description?: string;
  tone?: ToastTone;
  duration?: number;
  action?: { label: string; onClick: () => void };
}

interface ToastItem extends ToastInput {
  id: number;
  tone: ToastTone;
}

interface ToastContextValue {
  toast: (input: ToastInput) => number;
  dismiss: (id: number) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const TONES: Record<
  ToastTone,
  { icon: typeof CheckCircle2; ring: string; iconClass: string; bar: string }
> = {
  success: {
    icon: CheckCircle2,
    ring: "border-emerald-200",
    iconClass: "text-emerald-600 bg-emerald-50",
    bar: "bg-emerald-500",
  },
  error: {
    icon: XCircle,
    ring: "border-rose-200",
    iconClass: "text-rose-600 bg-rose-50",
    bar: "bg-rose-500",
  },
  info: {
    icon: Info,
    ring: "border-[#cddaff]",
    iconClass: "text-[#2a5ce6] bg-[#eef2ff]",
    bar: "bg-[#2a5ce6]",
  },
  warning: {
    icon: AlertTriangle,
    ring: "border-amber-200",
    iconClass: "text-amber-600 bg-amber-50",
    bar: "bg-amber-500",
  },
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const counter = useRef(0);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  const mounted = useMounted();

  const dismiss = useCallback((id: number) => {
    setItems((current) => current.filter((item) => item.id !== id));
    const timer = timers.current.get(id);
    if (timer) clearTimeout(timer);
    timers.current.delete(id);
  }, []);

  const toast = useCallback(
    (input: ToastInput) => {
      counter.current += 1;
      const id = counter.current;
      const item: ToastItem = { ...input, id, tone: input.tone ?? "info" };
      setItems((current) => [...current.slice(-3), item]);
      timers.current.set(
        id,
        setTimeout(() => dismiss(id), input.duration ?? 5200)
      );
      return id;
    },
    [dismiss]
  );

  useEffect(() => {
    const map = timers.current;
    return () => {
      map.forEach((timer) => clearTimeout(timer));
      map.clear();
    };
  }, []);

  const value = useMemo(() => ({ toast, dismiss }), [toast, dismiss]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {mounted &&
        createPortal(
          <div
            aria-live="polite"
            aria-label="Notifications"
            className="pointer-events-none fixed inset-x-3 bottom-3 z-[130] flex flex-col items-stretch gap-2 sm:inset-x-auto sm:bottom-5 sm:right-5 sm:w-[380px]"
          >
            {items.map((item) => {
              const tone = TONES[item.tone];
              const Icon = tone.icon;
              return (
                <div
                  key={item.id}
                  role="status"
                  className={cn(
                    "pointer-events-auto relative overflow-hidden rounded-2xl border bg-white p-4 shadow-[0_18px_45px_-18px_rgba(11,30,63,0.32)] animate-scale-in",
                    tone.ring
                  )}
                >
                  <span className={cn("absolute inset-x-0 top-0 h-[3px]", tone.bar)} />
                  <div className="flex items-start gap-3">
                    <span
                      className={cn(
                        "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full",
                        tone.iconClass
                      )}
                    >
                      <Icon className="size-[18px]" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1 pt-0.5">
                      <p className="text-[13.5px] font-semibold leading-5 text-ink">
                        {item.title}
                      </p>
                      {item.description && (
                        <p className="mt-1 text-[12.5px] leading-5 text-ink-soft">
                          {item.description}
                        </p>
                      )}
                      {item.action && (
                        <button
                          type="button"
                          onClick={() => {
                            item.action?.onClick();
                            dismiss(item.id);
                          }}
                          className="mt-2 text-[12.5px] font-semibold text-[#2a5ce6] hover:underline"
                        >
                          {item.action.label}
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => dismiss(item.id)}
                      className="rounded-lg p-1 text-muted transition-colors hover:bg-surface-2 hover:text-ink focus-ring"
                      aria-label="Dismiss notification"
                    >
                      <X className="size-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>,
          document.body
        )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used inside ToastProvider");
  return context;
}
