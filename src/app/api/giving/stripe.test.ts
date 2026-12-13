import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { generateToken } from "@/lib/auth";
import { GivingRepository } from "@/lib/giving";
import { GET, PUT } from "./route";

const ENV = "CAR_SHIP_GLOBAL_STRIPE_PAYMENT_LINK";
const LINK = "https://buy.stripe.com/fixtureOnly1234567890";
const API = "http://localhost/api/giving";

describe("Stripe giving", () => {
  beforeEach(() => {
    vi.stubEnv("ADMIN_PASSWORD", "fixture-only");
    vi.stubEnv(ENV, LINK);
    vi.spyOn(GivingRepository.prototype, "get").mockRejectedValue(new Error("offline"));
    vi.spyOn(GivingRepository.prototype, "update").mockRejectedValue(new Error("offline"));
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it.each([LINK, LINK.replace("buy.", "donate.")])("returns only the pinned Stripe checkout at %s", async paymentLink => {
    vi.stubEnv(ENV, paymentLink);
    const response = await GET(new NextRequest(API + "?paymentLink=https://example.com"));
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ provider: "stripe", configured: true, paymentLink });
    expect(GivingRepository.prototype.get).not.toHaveBeenCalled();
  });

  it("keeps provider changes outside the admin API and protects admin reads", async () => {
    const headers = { Authorization: "Bearer " + generateToken() };
    expect((await GET(new NextRequest(API + "?admin=1"))).status).toBe(401);
    const admin = await GET(new NextRequest(API + "?admin=1", { headers }));
    expect(await admin.json()).toEqual({ provider: "stripe", configured: true, paymentLink: LINK });
    const response = await PUT(new NextRequest(API, { method: "PUT", headers, body: JSON.stringify({
      expectedRevision: 0, zeffyCampaignUrl: "https://www.zeffy.com/donation-form/other",
    }) }));
    expect(response.status).toBe(409);
    expect(GivingRepository.prototype.update).not.toHaveBeenCalled();
  });

  it("hides invalid links without exposing secrets or falling back to another recipient", async () => {
    for (const bad of ["", "sk_live_fake", "https://buy.stripe.com/test_12345678901234567890",
      "https://donate.stripe.com/test_12345678901234567890",
      LINK.replace("buy.", "donate.stripe.com.evil."), LINK.replace("buy.", "donate-"),
      LINK.replace("buy.", "donate.").concat("?redirect=example"),
      LINK.replace("https:", "http:"), LINK.replace(".com/", ".com.example/"),
      LINK.replace(".com/", ".com:443/"), LINK.replace(".com/", ".com@other.example/"),
      LINK + "?redirect=example", LINK + "#success", LINK + "\n", LINK + "/extra"]) {
      vi.stubEnv(ENV, bad);
      const response = await GET(new NextRequest(API));
      expect(await response.json()).toEqual({ provider: "stripe", configured: false });
    }
    expect(GivingRepository.prototype.get).not.toHaveBeenCalled();
  });

  it("preserves an existing Zeffy campaign only when the Stripe setting is absent", async () => {
    vi.stubEnv(ENV, undefined);
    const campaignUrl = "https://www.zeffy.com/donation-form/previous";
    vi.mocked(GivingRepository.prototype.get).mockResolvedValue({
      schemaVersion: 1, revision: 1, updatedAt: new Date().toISOString(), zeffyCampaignUrl: campaignUrl,
    });
    expect(await (await GET(new NextRequest(API))).json()).toMatchObject({ configured: true, campaignUrl });
  });
});
