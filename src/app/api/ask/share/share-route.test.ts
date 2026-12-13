// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { generateToken } from "@/lib/auth";
import { GET, DELETE } from "@/app/api/insights/route";
import { POST } from "./route";

const kv = vi.hoisted(() => ({ get: vi.fn(), eval: vi.fn(), incr: vi.fn(), expire: vi.fn() }));
vi.mock("@vercel/kv", () => ({ kv }));

const topic = { topic: "t".repeat(1500), scripture: "s".repeat(100) };
const legacy = { id: "1", timestamp: "2026-01-01T00:00:00Z", topic: "Hope", scripture: "" };
function share(body: unknown) {
  return POST(new NextRequest("https://example.test/api/ask/share", {
    method: "POST", body: JSON.stringify(body),
  }));
}

function admin(id?: string) {
  return new NextRequest("https://example.test/api/insights" + (id ? "?id=" + id : ""), {
    method: id ? "DELETE" : "GET",
    headers: { Authorization: "Bearer " + generateToken() },
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  kv.incr.mockResolvedValue(1);
  const stored = [legacy, { ...legacy, id: "2" }];
  kv.get.mockImplementation(async () => structuredClone(stored));
  kv.eval.mockImplementation(async (_script, [key], [operation, value]) => {
    expect(key).toBe("insights");
    if (operation === "add") {
      stored.unshift(JSON.parse(value));
    } else {
      expect(operation).toBe("delete");
      const index = stored.findIndex((item) => item.id === value);
      if (index < 0) return 0;
      stored.splice(index, 1);
    }
    return 1;
  });
});

it("retains the legacy array shape after deletion of the last topic", async () => {
  expect((await DELETE(admin("1"))).status).toBe(200);
  expect((await DELETE(admin("2"))).status).toBe(200);
  expect(await (await GET(admin())).json()).toEqual({ insights: [] });
  expect((await share(topic)).status).toBe(201);
  expect(await kv.get("insights")).toEqual([expect.objectContaining(topic)]);
});

it("preserves legacy topics across simultaneous shares and deletion, without echoing private data", async () => {
  const responses = await Promise.all([share(topic), share(topic), DELETE(admin("1"))]);
  expect(responses.map((res) => res.status)).toEqual([201, 201, 200]);
  for (const response of responses) {
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(await response.json()).toEqual({ success: true });
  }
  const saved = await GET(admin());
  expect(saved.headers.get("cache-control")).toContain("no-store");
  const { insights } = await saved.json();
  expect(insights).toEqual([
    { ...topic, id: expect.any(String), timestamp: expect.any(String) },
    { ...topic, id: expect.any(String), timestamp: expect.any(String) },
    { ...legacy, id: "2" },
  ]);
  expect(insights[0].id).not.toBe(insights[1].id);
  expect((await DELETE(admin("1"))).status).toBe(404);
});

it("limits public requests and keeps the inbox admin-only", async () => {
  kv.incr.mockResolvedValue(9);
  expect((await share(topic)).status).toBe(429);
  const unauthorized = new NextRequest("https://example.test/api/insights?id=1");
  expect((await GET(unauthorized)).status).toBe(401);
  expect((await DELETE(unauthorized)).status).toBe(401);
  expect(kv.get).not.toHaveBeenCalled();
});

it.each([
  null, { topic: "missing reference" }, { ...topic, topic: " " }, { ...topic, scripture: 42 },
  { ...topic, topic: topic.topic + "x" }, { ...topic, scripture: topic.scripture + "x" },
  { ...topic, messages: ["private"] }, { ...topic, email: "extra" },
])("rejects invalid or extra fields (#%#)", async (input) => {
  expect((await share(input)).status).toBe(400);
  expect(kv.eval).not.toHaveBeenCalled();
});

it("does not treat storage failures as an empty inbox or overwrite existing data", async () => {
  kv.get.mockRejectedValue(new Error("private"));
  expect((await GET(admin())).status).toBe(503);
  kv.get.mockResolvedValue({ malformed: true });
  expect((await GET(admin())).status).toBe(503);
  kv.eval.mockResolvedValue(-1);
  expect((await share(topic)).status).toBe(503);
  expect((await DELETE(admin("1"))).status).toBe(503);
});

it("never confirms an unacknowledged write or discloses sensitive storage errors", async () => {
  kv.eval.mockRejectedValueOnce(new Error("private")).mockResolvedValueOnce(null).mockResolvedValue([0, 1]);
  for (const response of [await share(topic), await share(topic), await DELETE(admin("1"))]) {
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain("private");
  }
});
