import { expect, test } from "@playwright/test";
import { futureAdminToken } from "./helpers";

test("pastor can open shared topics, retry a failed read and remove a topic", async ({ page }, testInfo) => {
  if (testInfo.project.name === "mobile-chrome") {
    await page.setViewportSize({ width: 320, height: 700 });
  }
  const token = futureAdminToken("topics");
  await page.addInitScript((value) => localStorage.setItem("admin_token", value), token);
  const topic = "t".repeat(1500);
  const scripture = "r".repeat(100);
  let insights = [{ id: "1", timestamp: "2026-01-01T00:00:00Z", topic, scripture }];
  let release!: () => void;
  const loading = new Promise<void>((resolve) => { release = resolve; });
  let failed = true;
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/api/gatherings") {
      return route.fulfill({ json: { series: [], occurrences: [] } });
    }
    if (url.pathname !== "/api/insights") return route.fulfill({ json: {} });
    expect(route.request().headers().authorization).toBe("Bearer " + token);
    if (route.request().method() === "DELETE") {
      insights = insights.filter((item) => item.id !== url.searchParams.get("id"));
      return route.fulfill({ json: { success: true } });
    }
    if (failed) {
      await loading;
      return route.fulfill({ status: 503, json: { error: "Unavailable" } });
    }
    return route.fulfill({ json: { insights } });
  });

  await page.goto("/admin");
  await page.getByRole("link", { name: "Ask the Word topics" }).click();
  await expect(page.getByText("Loading shared topics…")).toBeVisible();
  release();
  await expect(page.getByText("We couldn’t load shared topics.")).toBeVisible();
  await expect(page.getByText(/No shared topics yet/)).toHaveCount(0);
  failed = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText(topic)).toBeVisible();
  await expect(page.getByText(scripture)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.getByRole("button", { name: "Delete topic" }).click();
  await expect(page.getByText(/No shared topics yet/)).toBeVisible();
  await page.reload();
  await expect(page.getByText(/No shared topics yet/)).toBeVisible();
});
