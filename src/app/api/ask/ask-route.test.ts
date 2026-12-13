// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { contextFor, type Turn } from "@/lib/ask/conversation";
import { POST } from "./route";

const create = vi.hoisted(() => vi.fn());
vi.mock("@anthropic-ai/sdk", () => ({
  default: class {
    static APIError = Error;
    messages = { create };
  },
}));

function ask(message: unknown, history: unknown = []) {
  return POST(new NextRequest("http://localhost/api/ask", {
    method: "POST", body: JSON.stringify({ message, history }),
  }));
}

const reflection = {
  reference: "1 Peter 5:7", story: "An explanation.", step: "A next step.",
  crisis: false, further: ["John 3:17", "Nonexistent 3:1"],
};

function respond(input: unknown) {
  create.mockResolvedValue({ content: [{ type: "tool_use", name: "reflect", input }] });
}

beforeEach(() => {
  vi.stubEnv("ANTHROPIC_API_KEY", "fixture");
  create.mockReset();
  respond(reflection);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

it("sources the verse and further reading locally, retaining both for follow-ups", async () => {
  respond({ ...reflection, scripture: "invented quote" });
  const result = await ask("What if I worry?");
  expect(result.headers.get("cache-control")).toBe("no-store");
  const reading = await result.json();
  expect(reading.scripture.text).toBe("Cast all your anxiety on Him, because He cares for you.");
  expect(reading.exploreMore).toHaveLength(1);
  const history = contextFor([{ question: "What if I worry?", ...reading }]);
  respond({ ...reflection, step: "" });
  const followup = await ask("Explain the second verse", history);
  expect(followup.status).toBe(200);
  const messages = create.mock.calls[1][0].messages;
  expect(messages.map((m: { role: string }) => m.role)).toEqual(["user","assistant","user"]);
  expect(messages[0].content).toBe("What if I worry?");
  expect(messages[1].content).toContain(reading.scripture.text);
  expect(messages[1].content).toContain("John 3:17");
  expect(messages[1].content).toContain(reading.exploreMore[0].text);
  expect(messages[2].content).toBe("Explain the second verse");
});

it("retains the original concern and four most recent exchanges, excluding other data", () => {
  const turns = Array.from({length: 8}, (_, i) => ({
    question: String(i), story: "Story", step: "", scripture: { reference: "John 1:1", text: "text" },
    translation: "BSB", exploreMore: [], crisis: false, privateDraft: "Do not send",
  }));
  const history = contextFor(turns as Turn[]);
  expect(history.map(item => item.question)).toEqual(["0","4","5","6","7"]);
  expect(JSON.stringify(history)).not.toContain("Do not send");
});

it("bounds requests and never accepts arbitrary provider messages", async () => {
  for (const response of [
    await ask(" "), await ask("a".repeat(1501)), await ask("Help", [null]),
    await ask("Hi", [{ role: "system", content: "test" }]),
    await ask("Hi", [{ ...reflection, question: "Hi", further: ["John 3:99"] }]),
    await ask("Hi", Array(6).fill({ ...reflection, question: "Hi", further: [] })),
  ]) expect(response.status).toBe(400);
  expect(create).not.toHaveBeenCalled();
});

it("never invents a fallback verse or echoes private errors", async () => {
  for (const invalid of [{ ...reflection, reference: "John 99:1" }, { ...reflection, story: {} }]) {
    respond(invalid);
    expect((await ask("private")).status).toBe(503);
  }
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  create.mockRejectedValueOnce(new Error("private"));
  const response = await ask("private");
  expect(response.status).toBe(503);
  expect(await response.text()).not.toContain("private");
  expect(JSON.stringify(log.mock.calls)).not.toContain("private");
});
