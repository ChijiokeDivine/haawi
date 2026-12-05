"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { ApiError, apiFetch } from "./api";

export function useMounted(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
}

export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (callback: () => void) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", callback);
      return () => media.removeEventListener("change", callback);
    },
    [query]
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false
  );
}

export function useApi<T>(
  path: string | null,
  options: { pollMs?: number; enabled?: boolean } = {}
) {
  const { pollMs, enabled = true } = options;
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(path && enabled));
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (!path || !enabled) {
      setLoading(false);
      return;
    }

    let alive = true;
    const controller = new AbortController();
    let timer: ReturnType<typeof setInterval> | undefined;

    const load = async (soft: boolean) => {
      if (!soft) setLoading(true);
      try {
        const result = await apiFetch<T>(path, {
          signal: controller.signal,
          timeoutMs: 20_000,
        });
        if (!alive) return;
        setData(result);
        setError(null);
        setErrorCode(null);
      } catch (caught) {
        if (!alive) return;
        if (caught instanceof ApiError) {
          if (caught.code === "timeout" && soft) return;
          setError(caught.message);
          setErrorCode(caught.code ?? null);
        } else {
          setError(caught instanceof Error ? caught.message : "Failed to load data");
          setErrorCode("unknown");
        }
      } finally {
        if (alive && !soft) setLoading(false);
      }
    };

    void load(false);

    if (pollMs && pollMs > 0) {
      timer = setInterval(() => void load(true), pollMs);
    }

    return () => {
      alive = false;
      controller.abort();
      if (timer) clearInterval(timer);
    };
  }, [path, pollMs, enabled, refreshKey]);

  const refresh = useCallback(() => setRefreshKey((key) => key + 1), []);

  return { data, error, errorCode, loading, refresh, setData };
}

export function useLocalStorage<T>(
  key: string,
  fallback: T
): [T, (value: T | ((current: T) => T)) => void] {
  const [state, setState] = useState<T>(fallback);
  const loaded = useRef(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw !== null) setState(JSON.parse(raw) as T);
    } catch {
      // Ignore corrupt or unavailable storage.
    } finally {
      loaded.current = true;
    }
  }, [key]);

  useEffect(() => {
    if (!loaded.current) return;
    try {
      window.localStorage.setItem(key, JSON.stringify(state));
    } catch {
      // Ignore quota errors.
    }
  }, [key, state]);

  const update = useCallback((value: T | ((current: T) => T)) => {
    setState((current) =>
      typeof value === "function" ? (value as (value: T) => T)(current) : value
    );
  }, []);

  return [state, update];
}

export function useCopy(timeout = 1600) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const copy = useCallback(
    async (value: string) => {
      try {
        await navigator.clipboard.writeText(value);
        setCopied(true);
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => setCopied(false), timeout);
        return true;
      } catch {
        return false;
      }
    },
    [timeout]
  );

  return { copied, copy };
}

export function useClickOutside<T extends HTMLElement>(
  onOutside: () => void,
  active = true
) {
  const ref = useRef<T | null>(null);
  const handler = useRef(onOutside);
  handler.current = onOutside;

  useEffect(() => {
    if (!active) return;
    const listener = (event: MouseEvent | TouchEvent) => {
      const node = ref.current;
      if (!node || node.contains(event.target as Node)) return;
      handler.current();
    };
    document.addEventListener("mousedown", listener);
    document.addEventListener("touchstart", listener);
    return () => {
      document.removeEventListener("mousedown", listener);
      document.removeEventListener("touchstart", listener);
    };
  }, [active]);

  return ref;
}

export function useLockBody(locked: boolean) {
  useEffect(() => {
    if (!locked) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [locked]);
}
