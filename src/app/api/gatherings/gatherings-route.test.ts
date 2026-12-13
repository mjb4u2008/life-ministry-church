import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  GATHERINGS_KEY,
  LEGACY_CONTENT_KEY,
  normalizeLegacyGatherings,
  type PublicGatheringsResponse,
} from "@/lib/gatherings";
import { GET } from "./route";

const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("@vercel/kv", () => ({ kv: { get } }));

const SHARED = "https://meet.google.com/abc-defg-hij";
const MIDWEEK = "https://meet.google.com/xyz-abcd-efg";

async function scheduleAt(instant: string): Promise<PublicGatheringsResponse> {
  vi.setSystemTime(new Date(instant));
  const response = await GET(new NextRequest("http://localhost/api/gatherings"));
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("no-store");
  return response.json();
}

describe("public weekly schedule", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubEnv("KV_REST_API_URL", "https://example.test");
    vi.stubEnv("KV_REST_API_TOKEN", "test");
    get.mockReset().mockResolvedValue(null);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("shows both meetings without storage or an invented joining link", async () => {
    vi.stubEnv("KV_REST_API_URL", undefined);
    vi.stubEnv("KV_REST_API_TOKEN", undefined);
    const result = await scheduleAt("2026-12-14T12:00:00Z");
    expect(result.upcoming.map((item) => item.startsAt)).toEqual([
      "2026-12-17T00:30:00.000Z", "2026-12-20T16:30:00.000Z",
    ]);
    const live = await scheduleAt("2026-12-17T00:30:00Z");
    expect(live.featured?.title).toBe("Wednesday Word");
    expect(live.featured).not.toHaveProperty("joinUrl");
    expect(get).not.toHaveBeenCalled();
  });

  it("rolls over in both directions and only exposes the shared room during the joining window", async () => {
    get.mockImplementation(async (key) => key === LEGACY_CONTENT_KEY ? {
      thisSunday: { date: "2026-12-13", title: "Grace for Today" },
      googleMeetLink: SHARED,
    } : null);
    const sunday = await scheduleAt("2026-12-13T18:29:59Z");
    expect(sunday.featured).toMatchObject({ title: "Grace for Today", joinUrl: SHARED });
    const next = await scheduleAt("2026-12-13T18:30:00Z");
    expect(next.featured?.localDate).toBe("2026-12-16");
    expect(next.upcoming.map((item) => item.title)).toEqual(["Wednesday Word", "Sunday Worship"]);
    expect(JSON.stringify(next)).not.toContain(SHARED);
    const before = await scheduleAt("2026-12-16T23:59:59Z");
    expect(JSON.stringify(before)).not.toContain(SHARED);
    const open = await scheduleAt("2026-12-17T00:00:00Z");
    expect(open.featured).toMatchObject({ localDate: "2026-12-16", joinUrl: SHARED });
    const after = await scheduleAt("2026-12-17T02:30:00Z");
    expect(after.featured?.localDate).toBe("2026-12-20");
    expect(JSON.stringify(after)).not.toContain(SHARED);
  });

  it("keeps a dated Wednesday message and independent link without reusing Sunday content", async () => {
    get.mockImplementation(async (key) => key === LEGACY_CONTENT_KEY ? {
      weeklyMessage: { title: "Sunday message", scripture: "Psalm 23" },
      thisWednesday: { date: "2026-08-12", title: "Midweek wisdom" },
      googleMeetLink: SHARED,
      wednesdayMeetLink: MIDWEEK,
    } : null);
    const live = await scheduleAt("2026-08-12T23:30:00Z");
    expect(live.featured).toMatchObject({
      title: "Midweek wisdom", scripture: "", joinUrl: MIDWEEK,
      startsAt: "2026-08-12T23:30:00.000Z",
    });
    expect(JSON.stringify(live)).not.toContain(SHARED);
    expect(live.upcoming.map((item) => item.localDate)).toEqual(["2026-08-16"]);
  });

  it("respects disabled series, date overrides, drafts, cancellations and replays", async () => {
    const store = normalizeLegacyGatherings({
      thisWednesday: { date: "2026-12-16", title: "A private draft" },
      googleMeetLink: SHARED,
    }, new Date("2026-12-14T12:00:00Z"));
    store.series[0].enabled = false;
    const message = store.occurrences[0];
    message.status = "draft";
    get.mockImplementation(async (key) => key === GATHERINGS_KEY ? store : null);
    for (const status of ["draft", "cancelled"] as const) {
      message.status = status;
      const result = await scheduleAt("2026-12-17T00:35:00Z");
      expect(result.upcoming.map((item) => item.localDate)).toEqual(["2026-12-23"]);
      expect(JSON.stringify(result)).not.toContain("A private draft");
      expect(JSON.stringify(result)).not.toContain(SHARED);
    }
    message.status = "published";
    message.startsAt = "2026-12-17T01:00:00.000Z";
    message.meetUrlOverride = MIDWEEK;
    message.replayUrl = "https://youtu.be/recording";
    const published = await scheduleAt("2026-12-17T00:35:00Z");
    expect(published.upcoming).toHaveLength(1);
    expect(published.featured).toMatchObject({ startsAt: message.startsAt, joinUrl: MIDWEEK });
    const ended = await scheduleAt(message.endsAt);
    expect(ended.recent[0]).toMatchObject({ status: "completed", replayUrl: message.replayUrl });
    expect(ended.recent[0]).not.toHaveProperty("joinUrl");
    expect(ended.featured?.localDate).toBe("2026-12-23");
    expect(store.occurrences).toHaveLength(1);
    expect(message.status).toBe("published");
  });

  it("preserves Eastern wall-clock times on both sides of daylight saving transitions", async () => {
    const spring = await scheduleAt("2027-03-13T20:00:00Z");
    expect(spring.upcoming.map((item) => item.startsAt)).toEqual([
      "2027-03-14T15:30:00.000Z", "2027-03-17T23:30:00.000Z",
    ]);
    const fall = await scheduleAt("2026-10-31T20:00:00Z");
    expect(fall.upcoming.map((item) => item.startsAt)).toEqual([
      "2026-11-01T16:30:00.000Z", "2026-11-05T00:30:00.000Z",
    ]);
  });

  it("skips nonexistent local times and keeps overnight meetings visible", async () => {
    const store = normalizeLegacyGatherings({ googleMeetLink: SHARED });
    const sunday = store.series[0].schedule!;
    sunday.localTime = "02:30";
    get.mockImplementation(async (key) => key === GATHERINGS_KEY ? store : null);
    const spring = await scheduleAt("2027-03-13T20:00:00Z");
    expect(spring.upcoming.map((item) => item.localDate)).toEqual(["2027-03-17", "2027-03-21"]);
    sunday.localTime = "23:30";
    const monday = await scheduleAt("2027-03-15T04:30:00Z");
    expect(monday.featured).toMatchObject({ localDate: "2027-03-14", joinUrl: SHARED });
  });
});
