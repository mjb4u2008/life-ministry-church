import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route("**/api/gatherings", r => r.fulfill({ json: { featured: null, series: [], upcoming: [], recent: [] } }));
  await page.route("**/api/daily-scripture", r => r.fulfill({ json: {} }));
  await page.route("**/api/prayers", r => r.fulfill({ json: { prayers: [] } }));
  await page.route("**/api/testimonies", r => r.fulfill({ json: { testimonies: [] } }));
  await page.route("**/api/events", r => r.fulfill({ json: { events: [] } }));
  await page.route("https://www.youtube-nocookie.com/**", r => r.fulfill({ contentType: "text/html", body: "Player" }));
});

test("Pastor Mike’s message opens over the page and closes without losing your place", async ({ page }) => {
  const response = await page.goto("/#pastor");
  expect(response?.headers()["content-security-policy"]).toContain("https://www.youtube-nocookie.com");
  const feature = page.locator("#pastor");
  const watch = feature.getByRole("button", { name: /Watch the message/ });
  await expect(feature.getByRole("link", { name: "I’m new here" })).toHaveAttribute("href", "/welcome");
  await expect(feature.getByRole("link", { name: "TikTok" })).toHaveAttribute("href", "https://www.tiktok.com/@l.i.f.e.ministry");
  const player = page.locator("#welcome iframe");
  await expect(player).toHaveCount(0);
  await page.getByRole("button", { name: "Play ambient music" }).click();
  await expect(page.getByRole("button", { name: "Pause ambient music" })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await expect(feature.getByRole("heading", { name: "The Perfect Love Letter" })).toBeVisible();
  // Finish the hash navigation before comparing scroll positions across the dialog.
  await feature.evaluate(el => el.scrollIntoView({ behavior: "instant" }));
  await expect(watch).toBeInViewport();
  const layout = await feature.evaluate(section => {
    const title = section.querySelector("h2")!.getBoundingClientRect();
    const preview = section.querySelector('button[aria-haspopup="dialog"]')!.getBoundingClientRect();
    return { gap: preview.top - title.bottom, center: (preview.left + preview.right) / 2, width: preview.width };
  });
  expect(layout.gap).toBeGreaterThan(0);
  expect(Math.abs(layout.center - page.viewportSize()!.width / 2)).toBeLessThan(10);
  if (page.viewportSize()!.width >= 1200) expect(layout.width).toBeGreaterThan(610);
  await expect.poll(() => watch.locator("img").evaluate(el => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  const position = await page.evaluate(() => window.scrollY);
  await watch.click();
  const popup = page.getByRole("dialog");
  await expect(popup).toBeVisible();
  await expect(page.locator("header audio")).toHaveJSProperty("paused", true);
  await expect(popup.locator("iframe")).toHaveAttribute("src", /^https:\/\/www\.youtube-nocookie\.com\/embed\/wbU68LOwOIo\?/);
  await expect(popup.getByRole("button", { name: "Close" })).toBeInViewport();
  expect(await page.evaluate(() => window.scrollY)).toBe(position);
  await page.keyboard.press("Escape");
  await expect(player).toHaveCount(0);
  await expect(watch).toBeFocused();
  expect(await page.evaluate(() => window.scrollY)).toBe(position);
  await watch.click();
  await popup.getByRole("button", { name: "Write a private note" }).click();
  await expect(player).toHaveCount(0);
  await expect(popup.getByRole("textbox")).toHaveCount(1);
  await popup.getByRole("button", { name: "Close" }).click();
  await expect(watch).toBeFocused();
  await watch.click();
  await page.context().route("https://youtu.be/**", route => route.fulfill({ contentType: "text/plain", body: "Video" }));
  const opened = page.context().waitForEvent("page");
  await popup.getByRole("link", { name: "Open on YouTube" }).click();
  const tab = await opened;
  await expect(tab).toHaveURL("https://youtu.be/wbU68LOwOIo");
  await tab.close();
  await expect(player).toHaveCount(0);
  await expect(watch).toBeVisible();
});

test("the daily verse stays visible and its reflection opens on demand", async ({ page }) => {
  const reading = { verse: "Be still, and know that I am God.", reference: "Psalm 46:10", reflection: "Take a quiet moment today." };
  await page.route("**/api/daily-scripture", route => route.fulfill({ json: reading }));
  await page.goto("/");
  const section = page.getByRole("region", { name: "A word for today" });
  await expect(section).toContainText(reading.verse);
  await expect(section.getByText(reading.reference)).toBeVisible();
  const reflection = section.getByText(reading.reflection);
  await expect(reflection).toBeHidden();
  const toggle = section.getByText("Read the reflection");
  await toggle.click();
  await expect(reflection).toBeVisible();
  await toggle.press("Enter");
  await expect(reflection).toBeHidden();
  await expect(section.locator("blockquote")).toBeVisible();

  await page.route("**/api/daily-scripture", route => route.fulfill({ json: { ...reading, reflection: "" } }));
  await page.reload();
  await expect(section.getByText(reading.reference)).toBeVisible();
  await expect(toggle).toHaveCount(0);
});

test("private notes need no identity or contact details, and stay put on a failed send", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  const submissions: unknown[] = [];
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/care", async route => {
    submissions.push(route.request().postDataJSON());
    if (submissions.length === 1) {
      await pending;
      return route.fulfill({ status: 503, json: { error: "Temporary failure" } });
    }
    await route.fulfill({ status: 202, json: { submitted: true } });
  });
  await page.goto("/");
  const write = page.locator("#pastor").getByRole("button", { name: "Write a private note" });
  await write.scrollIntoViewIfNeeded();
  const height = () => page.locator("#welcome").evaluate(el => el.clientHeight);
  const before = await height();
  await write.click();
  const popup = page.getByRole("dialog");
  const note = popup.getByLabel("Dear Pastor Mike,");
  const reply = popup.getByRole("checkbox");
  await expect(popup.getByRole("textbox")).toHaveCount(1);
  await note.fill("A private message");
  await reply.check();
  await popup.getByLabel("Your email").fill("private@example.com");
  expect(await height()).toBe(before);
  await reply.uncheck();
  await popup.getByRole("button", { name: "Send private note" }).click();
  await expect.poll(() => submissions.length).toBe(1);
  await page.keyboard.press("Escape");
  await expect(popup).toBeVisible();
  release();
  await expect(popup.getByRole("alert")).toBeVisible();
  await expect(note).toHaveValue("A private message");
  await popup.getByRole("button", { name: "Send private note" }).click();
  await expect(popup.getByRole("status")).toContainText("Your note was sent");
  expect(submissions[1]).toEqual({ kind: "note", message: "A private message", website: "" });
  await popup.getByRole("button", { name: "Done" }).click();
  await expect(write).toBeFocused();
  expect(await height()).toBe(before);
  await write.click();
  await expect(note).toHaveValue("");
  await note.fill("Please reply");
  await reply.check();
  await popup.getByLabel("Your email").fill("sender@example.com");
  await popup.getByRole("button", { name: "Send private note" }).click();
  await expect(popup.getByRole("status")).toContainText("Your note was sent");
  expect(submissions[2]).toMatchObject({ kind: "note", contactPermission: true, email: "sender@example.com", message: "Please reply" });
});
