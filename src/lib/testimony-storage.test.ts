import { beforeEach, describe, expect, it, vi } from "vitest";
import { kv } from "@vercel/kv";
import { addTestimony, incrementBlessedCount } from "./data";

vi.mock("@vercel/kv", () => ({ kv: { get: vi.fn(), set: vi.fn() } }));

const story = { name: "Anonymous", isAnonymous: true, text: "Thankful for a friend." };

describe("community testimony delivery", () => {
  beforeEach(() => vi.resetAllMocks());

  it("does not overwrite other testimonies after a failed read", async () => {
    vi.mocked(kv.get).mockRejectedValueOnce(new Error("offline"));
    await expect(addTestimony(story)).rejects.toThrow("offline");
    expect(kv.set).not.toHaveBeenCalled();
  });

  it("reports failed saves for submissions and reactions", async () => {
    vi.mocked(kv.get).mockResolvedValue([{ ...story, id: "1", blessedCount: 0, approved: true }]);
    vi.mocked(kv.set).mockRejectedValue(new Error("offline"));
    await expect(addTestimony(story)).rejects.toThrow("offline");
    await expect(incrementBlessedCount("1")).rejects.toThrow("offline");
  });
});
