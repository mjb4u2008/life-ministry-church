import { NextRequest } from "next/server";
import { afterEach, expect, it, vi } from "vitest";
import { generateToken } from "@/lib/auth";
import { GET as prayerWall } from "../prayers/route";
import { GET, PATCH, POST } from "./route";

vi.mock("@vercel/kv", () => {
  const records = new Map<string, string>();
  return {
    kv: {
      incr: async () => 1,
      expire: async () => 1,
      get: async (key: string) => JSON.parse(records.get(key) ?? "null"),
      eval: async (_script: string, [key]: string[], [revision, value]: string[]) => {
        records.set(key, value);
        return [1, Number(revision) + 1];
      },
    },
  };
});

afterEach(() => { vi.unstubAllEnvs(); });

it("keeps notes out of public feeds through submission, moderation and follow-up", async () => {
  vi.stubEnv("ADMIN_PASSWORD", "note-test-fixture");
  const api = "http://localhost/api/care";
  const headers = { Authorization: "Bearer " + generateToken() };
  const note = { kind: "note", message: "A personal question.", contactPermission: true, email: "pat@example.com" };
  const submitted = await POST(new NextRequest(api, {
    method: "POST", body: JSON.stringify({ ...note, sharePublic: true }),
  }));
  expect(submitted.status).toBe(202);
  const { id } = await submitted.json();
  const readInbox = async () => (await GET(new NextRequest(api + "?admin=1", { headers }))).json();
  const inbox = await readInbox();
  expect(inbox.records).toMatchObject([{ id, ...note, visibility: "private" }]);

  const patch = (updates: object) => PATCH(new NextRequest(api, {
    method: "PATCH", headers, body: JSON.stringify({ id, expectedRevision: inbox.revision, updates }),
  }));
  expect((await patch({ visibility: "public" })).status).toBe(400);
  expect((await patch({ moderationStatus: "approved" })).status).toBe(400);
  expect((await patch({ careStatus: "contacted" })).status).toBe(200);
  expect((await readInbox()).records).toMatchObject([{ id, ...note, careStatus: "contacted", visibility: "private" }]);
  expect(await (await GET(new NextRequest(api))).json()).toEqual({ prayers: [] });
  expect(await (await prayerWall()).json()).toEqual({ prayers: [] });
});
