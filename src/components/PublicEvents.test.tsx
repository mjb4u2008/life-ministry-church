import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { PublicEventsProvider, usePublicEvents } from "./PublicEvents";

const route = vi.hoisted(() => ({ path: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => route.path }));

function EventLink() {
  const { events } = usePublicEvents();
  return events.length ? <a href="/events">Events</a> : null;
}

const shell = () => <PublicEventsProvider><EventLink /><EventLink /></PublicEventsProvider>;

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  route.path = "/";
});

it("uses one public feed, rechecks on navigation, and hides expired events on an open page", async () => {
  vi.useFakeTimers();
  const event = { startsAt: new Date().toISOString(), endsAt: new Date(Date.now() + 5000).toISOString() };
  const fetch = vi.fn()
    .mockResolvedValueOnce({ ok: true, json: async () => ({ events: [] }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ events: [event] }) });
  vi.stubGlobal("fetch", fetch);
  const { rerender } = render(shell());
  await act(() => vi.advanceTimersByTimeAsync(0));
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole("link")).toBeNull();
  route.path = "/welcome";
  rerender(shell());
  await act(() => vi.advanceTimersByTimeAsync(0));
  expect(screen.getAllByRole("link")).toHaveLength(2);
  await act(() => vi.advanceTimersByTimeAsync(5000));
  expect(screen.queryByRole("link")).toBeNull();
  route.path = "/admin/events";
  rerender(shell());
  await act(() => vi.advanceTimersByTimeAsync(0));
  expect(fetch).toHaveBeenCalledTimes(2);
});

it("hides the links on a failed refresh even after a successful response", async () => {
  const fetch = vi.fn()
    .mockResolvedValueOnce({ ok: true, json: async () => ({ events: [{ startsAt: new Date().toISOString() }] }) })
    .mockRejectedValueOnce(new Error("offline"));
  vi.stubGlobal("fetch", fetch);
  render(shell());
  expect(await screen.findAllByRole("link")).toHaveLength(2);
  await act(async () => { window.dispatchEvent(new Event("focus")); });
  expect(screen.queryByRole("link")).toBeNull();
});
