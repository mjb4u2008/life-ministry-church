"use client";

import { useCallback, useEffect, useState } from "react";
import { MINISTRY_JOIN_WINDOW_MINUTES } from "@/lib/gatherings/time";
import type { PublicGatheringsResponse } from "@/lib/gatherings";

interface GatheringsState {
  data: PublicGatheringsResponse | null;
  error: string | null;
  loading: boolean;
  retry: () => void;
}

const REFRESH_INTERVAL_MS = 30_000;
export const GATHERINGS_REQUEST_TIMEOUT_MS = 8_000;

function isPublicGatheringsResponse(value: unknown): value is PublicGatheringsResponse {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<PublicGatheringsResponse>;
  return (
    Array.isArray(candidate.series) &&
    Array.isArray(candidate.upcoming) &&
    Array.isArray(candidate.recent) &&
    (candidate.featured === null || typeof candidate.featured === "object")
  );
}

export function useGatherings(): GatheringsState {
  const [data, setData] = useState<PublicGatheringsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [requestVersion, setRequestVersion] = useState(0);

  const load = useCallback(async (signal?: AbortSignal) => {
    const requestController = new AbortController();
    let timedOut = false;
    const abortRequest = () => requestController.abort();
    signal?.addEventListener("abort", abortRequest, { once: true });
    const timeout = window.setTimeout(() => {
      timedOut = true;
      requestController.abort();
    }, GATHERINGS_REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch("/api/gatherings", {
        cache: "no-store",
        signal: requestController.signal,
      });
      if (!response.ok) throw new Error(`Request failed with ${response.status}`);
      const payload: unknown = await response.json();
      if (!isPublicGatheringsResponse(payload)) {
        throw new Error("The gathering response was not valid");
      }
      if (signal?.aborted) return;
      setData(payload);
      setError(null);
    } catch (loadError) {
      if (signal?.aborted) return;
      if (
        loadError instanceof DOMException &&
        loadError.name === "AbortError" &&
        !timedOut
      ) return;
      setError("We couldn’t load the gathering schedule right now.");
    } finally {
      window.clearTimeout(timeout);
      signal?.removeEventListener("abort", abortRequest);
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    const refresh = window.setInterval(() => void load(controller.signal), REFRESH_INTERVAL_MS);
    return () => {
      controller.abort();
      window.clearInterval(refresh);
    };
  }, [load, requestVersion]);

  // Do not rely on a successful network refresh to close an expired room.
  useEffect(() => {
    if (!data?.featured) return;
    const now = Date.now();
    const next = Math.min(...[data.featured, ...data.upcoming].flatMap((item) => {
      const start = Date.parse(item.startsAt);
      const open = item.joinOpensAt ? Date.parse(item.joinOpensAt) : start - MINISTRY_JOIN_WINDOW_MINUTES * 60_000;
      return [open, start, Date.parse(item.endsAt)];
    }).filter((stamp) => stamp > now));
    const update = () => {
      setData((current) => {
        if (!current?.featured || current.featured.status === "completed") return current;
        const timestamp = Date.now();
        const upcoming = current.upcoming.filter((item) => Date.parse(item.endsAt) > timestamp);
        const featured = Date.parse(current.featured.endsAt) > timestamp
          ? current.featured : upcoming[0] ?? null;
        return { ...current, featured, upcoming };
      });
      setRequestVersion((version) => version + 1);
    };
    const timer = Number.isFinite(next)
      ? window.setTimeout(update, Math.min(next - now + 50, 2_147_483_647)) : undefined;
    const resume = () => { if (!document.hidden) update(); };
    document.addEventListener("visibilitychange", resume);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [data]);

  return {
    data,
    error,
    loading,
    retry: () => {
      setLoading(true);
      setRequestVersion((version) => version + 1);
    },
  };
}
