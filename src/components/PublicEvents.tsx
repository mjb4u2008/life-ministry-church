"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import type { PublicMinistryEvent } from "@/lib/events/types";
import { eventVisibleUntil } from "@/lib/events/serializer";

interface EventsState {
  events: PublicMinistryEvent[];
  loading: boolean;
  error: string;
}

const initial: EventsState = { events: [], loading: true, error: "" };
const PublicEvents = createContext({ ...initial, retry: () => {} });

export function usePublicEvents() {
  return useContext(PublicEvents);
}

// The navigation and calendar use the same public feed. Weekly gatherings
// have a separate schedule and never make an empty events tab appear.
export function PublicEventsProvider({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [state, setState] = useState(initial);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (path.startsWith("/admin")) return;
    const controller = new AbortController();
    let pending = false;
    const load = async () => {
      if (pending) return;
      pending = true;
      try {
        const response = await fetch("/api/events", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error();
        const { events } = await response.json();
        if (!Array.isArray(events)) throw new Error();
        const visible = events.filter((event) => eventVisibleUntil(event) > Date.now());
        if (!controller.signal.aborted) setState({ events: visible, error: "", loading: false });
      } catch {
        if (!controller.signal.aborted) {
          setState({ events: [], error: "Events couldn’t load right now. Please try again.", loading: false });
        }
      } finally {
        pending = false;
      }
    };
    const timer = window.setTimeout(load, 0);
    window.addEventListener("focus", load);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      window.removeEventListener("focus", load);
    };
  }, [path, version]);

  useEffect(() => {
    if (!state.events.length) return;
    const expiry = Math.min(...state.events.map(eventVisibleUntil));
    const timer = window.setTimeout(() => {
      setState((current) => ({
        ...current, events: current.events.filter((event) => eventVisibleUntil(event) > Date.now()),
      }));
    }, Math.min(expiry - Date.now(), 2_147_483_647));
    return () => window.clearTimeout(timer);
  }, [state.events]);

  const retry = () => {
    setState(initial);
    setVersion((previous) => previous + 1);
  };
  return <PublicEvents.Provider value={{ ...state, retry }}>{children}</PublicEvents.Provider>;
}
