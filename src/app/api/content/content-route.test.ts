import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({ get: vi.fn(), set: vi.fn(), verifyToken: vi.fn() }));
vi.mock("@vercel/kv", () => ({ kv: { get: mocks.get, set: mocks.set } }));
vi.mock("@/lib/auth", () => ({ verifyToken: mocks.verifyToken }));

import { GET, PUT } from "./route";

const content = {
  weeklyMessage: { title: "Welcome", scripture: "Psalm 1", description: "Join us" },
  serviceSchedule: { dayOfWeek: 0, hour: 8, minute: 30, timezone: "America/Los_Angeles" },
  lobbyOpen: false,
  serviceLive: false,
  roomName: "private-room",
  testMode: false,
  socialLinks: { tiktok: "", instagram: "" },
  tiktokVideos: [],
  lastUpdated: "2030-08-09T12:00:00.000Z",
  googleMeetLink: "https://meet.google.com/private-link",
  youtubeLatestUrl: "",
  thisSunday: { date: "2030-08-11", title: "Hope", scripture: "Psalm 1", description: "Join" },
  upcomingEvents: [],
  contactEmail: "",
  contactPhone: "",
  youtubeVideos: [],
};

describe("legacy content privacy", () => {
  beforeEach(() => {
    mocks.get.mockReset().mockResolvedValue(content);
    mocks.set.mockReset();
    mocks.verifyToken.mockReset();
  });

  it("never exposes the stored Meet link or private legacy controls publicly", async () => {
    const response = await GET(new NextRequest("http://localhost/api/content"));
    const raw = await response.text();
    expect(response.status).toBe(200);
    expect(raw).not.toContain("meet.google.com");
    expect(raw).not.toContain("private-room");
    expect(JSON.parse(raw)).not.toHaveProperty("googleMeetLink");
  });

  it("requires admin auth before returning the full compatibility record", async () => {
    expect((await GET(new NextRequest("http://localhost/api/content?admin=1"))).status).toBe(401);
    expect(mocks.get).not.toHaveBeenCalled();
    mocks.verifyToken.mockReturnValue(true);
    const response = await GET(new NextRequest("http://localhost/api/content?admin=1", { headers: { authorization: "Bearer valid" } }));
    expect((await response.json()).googleMeetLink).toBe(content.googleMeetLink);
  });

  it("allows editing a confirmed legacy record that predates the archive", async () => {
    mocks.verifyToken.mockReturnValue(true);
    mocks.get.mockResolvedValueOnce({ ...content, youtubeVideos: undefined });
    const response = await GET(new NextRequest("http://localhost/api/content?admin=1", {
      headers: { authorization: "Bearer valid" },
    }));
    expect(response.status).toBe(200);
    expect((await response.json()).youtubeVideos).toEqual([]);
  });

  it("blocks editing during a KV outage and returns the real archive after recovery", async () => {
    mocks.verifyToken.mockReturnValue(true);
    const request = () => new NextRequest("http://localhost/api/content?admin=1", {
      headers: { authorization: "Bearer valid" },
    });
    const youtubeVideos = [{ id: "existing", title: "Sunday Worship" }];
    mocks.get.mockRejectedValueOnce(new Error("unavailable"))
      .mockResolvedValueOnce({ ...content, youtubeVideos });
    const failure = await GET(request());
    expect(failure.status).toBe(500);
    expect(await failure.json()).not.toHaveProperty("youtubeVideos");
    const recovered = await GET(request());
    expect((await recovered.json()).youtubeVideos).toEqual(youtubeVideos);
    expect(mocks.set).not.toHaveBeenCalled();
  });

  it("keeps the public fallback but never uses it to save over a failed read", async () => {
    mocks.get.mockRejectedValue(new Error("unavailable"));
    const response = await GET(new NextRequest("http://localhost/api/content"));
    expect(response.status).toBe(200);
    expect((await response.json()).youtubeVideos).toEqual([]);

    mocks.verifyToken.mockReturnValue(true);
    const save = await PUT(new NextRequest("http://localhost/api/content", {
      method: "PUT",
      headers: { authorization: "Bearer valid" },
      body: JSON.stringify({ youtubeVideos: [] }),
    }));
    expect(save.status).toBe(500);
    expect(mocks.set).not.toHaveBeenCalled();
  });
});
