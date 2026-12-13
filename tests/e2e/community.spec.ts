import { expect, test } from "@playwright/test";

const prayer = "How can we pray for you?";
const testimony = "What has God done in your life?";

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/events", route => route.fulfill({ json: { events: [] } }));
  await page.route("**/api/prayers", route => route.fulfill({ json: { prayers: [] } }));
  await page.route("**/api/testimonies", route => route.fulfill({ json: { testimonies: [] } }));
});

for (const [path, prompt, send] of [
  ["/community", prayer, "Send prayer request"],
  ["/testimonies", testimony, "Send testimony"],
]) {
  test(`${path} opens ready to write without scrolling`, async ({ page, isMobile }) => {
    if (isMobile) await page.setViewportSize({ width: 320, height: 568 });
    await page.goto(path);
    const field = page.getByRole("textbox", { name: prompt });
    const next = page.getByRole("button", { name: "Continue" });
    await expect(field).toBeVisible();
    await page.evaluate(async () => { await document.fonts.ready; });
    await expect(page.locator("textarea:visible")).toHaveCount(1);
    await expect(field).toBeInViewport({ ratio: 1 });
    await expect(next).toBeInViewport({ ratio: 1 });
    await expect(next).toBeDisabled();
    expect(await page.evaluate(() => scrollY === 0 && document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await field.fill("I’m grateful for my family.");
    await next.click();
    await expect(page.getByRole("button", { name: send })).toBeInViewport({ ratio: 1 });
    if (path === "/community") {
      await page.getByRole("checkbox", { name: /may email me/i }).check();
      await expect(page.getByRole("button", { name: send })).toBeInViewport({ ratio: 1 });
    }
    await page.getByRole("button", { name: "Back", exact: true }).click();
    await expect(field).toHaveValue("I’m grateful for my family.");
  });
}

test("switching modes keeps separate drafts and sends only the testimony", async ({ page }) => {
  const posts: unknown[] = [];
  await page.route("**/api/testimonies", route => {
    if (route.request().method() !== "POST") return route.fallback();
    const body = route.request().postDataJSON();
    posts.push(body);
    return route.fulfill({ status: 201, json: { ...body, id: "new", approved: false } });
  });
  await page.goto("/testimonies");
  await expect(page).toHaveURL(/\/community\?tab=testimonies$/);
  await page.getByLabel(testimony).fill("I found a home.");
  await page.getByRole("button", { name: "Prayer requests", exact: true }).click();
  await page.getByLabel(prayer).fill("Please pray for my move.");
  await page.getByRole("button", { name: "Testimonies", exact: true }).click();
  await expect(page.getByLabel(testimony)).toHaveValue("I found a home.");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Send testimony" }).click();
  await expect(page.getByRole("heading", { name: "Testimony received" })).toBeVisible();
  expect(posts).toEqual([{ name: "Anonymous", isAnonymous: true, text: "I found a home." }]);
  await page.getByRole("button", { name: "Prayer requests", exact: true }).click();
  await expect(page.getByLabel(prayer)).toHaveValue("Please pray for my move.");
});

test("a failed public prayer retains consent and contact details for retry", async ({ page }) => {
  const posts: unknown[] = [];
  await page.route("**/api/prayers", route => {
    if (route.request().method() !== "POST") return route.fallback();
    posts.push(route.request().postDataJSON());
    return route.fulfill(posts.length === 1
      ? { status: 503, json: { error: "Please try again." } }
      : { status: 202, json: { submitted: true, pendingReview: true } });
  });
  await page.goto("/community");
  await page.getByLabel(prayer).fill("Pray for my new job.");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("radio", { name: /share publicly after approval/i }).check();
  await page.getByLabel("Your name (optional)").fill("Sam");
  await page.getByRole("checkbox", { name: /pastor mike may email me/i }).check();
  await page.getByRole("textbox", { name: "Email" }).fill("sam@example.com");
  const send = page.getByRole("button", { name: "Send prayer request" });
  await send.click();
  await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
  await send.click();
  await expect(page.getByRole("heading", { name: "Prayer received" })).toBeVisible();
  expect(posts).toHaveLength(2);
  expect(posts[1]).toEqual(posts[0]);
  expect(posts[1]).toMatchObject({
    request: "Pray for my new job.", name: "Sam", isAnonymous: false, sharePublic: true,
    contactPermission: true, email: "sam@example.com", preferredContact: "email",
  });
});

for (const [path, feed, open, reaction] of [
  ["/community", "prayers", "Pray for others", /I[’']m praying/i],
  ["/testimonies", "testimonies", "Read testimonies", /This blessed me/i],
] as const) {
  test(`read and react to ${feed} one at a time`, async ({ page, isMobile }) => {
    if (isMobile) await page.setViewportSize({ width: 320, height: 568 });
    const entries = ["First message. ".repeat(120), "Second message"].map((message, i) => ({
      id: String(i), name: "Taylor", isAnonymous: false, createdAt: new Date().toISOString(),
      ...(feed === "prayers" ? { request: message, prayerCount: 0 } : { text: message, approved: true, blessedCount: 0 }),
    }));
    const patches: unknown[] = [];
    let release!: () => void;
    const saving = new Promise<void>(resolve => { release = resolve; });
    await page.route(`**/api/${feed}`, async route => {
      if (route.request().method() === "GET") return route.fulfill({ json: { [feed]: entries } });
      if (route.request().method() !== "PATCH") return route.abort();
      patches.push(route.request().postDataJSON());
      await saving;
      return route.fulfill({ json: { ...entries[1], [feed === "prayers" ? "prayerCount" : "blessedCount"]: 1 } });
    });
    await page.goto(path);
    await page.getByRole("button", { name: open }).click();
    await expect(page.getByText("First message")).toBeVisible();
    await expect(page.getByRole("button", { name: /^Write a/i })).toBeInViewport({ ratio: 1 });
    await page.getByRole("main").getByRole("button", { name: /^Next/i }).click();
    await expect(page.getByText("Second message")).toBeVisible();
    await page.getByRole("button", { name: reaction }).click();
    await expect.poll(() => patches).toEqual([{ id: "1", increment: true }]);
    const write = page.getByRole("button", { name: /^Write a/i });
    await expect(write).toBeDisabled();
    release();
    await expect(write).toBeEnabled();
    await page.getByRole("button", { name: /^Previous/i }).click();
    await expect(page.getByText("First message")).toBeVisible();
  });
}

test("reader distinguishes loading, failed and empty results without losing the draft", async ({ page }) => {
  let release!: () => void;
  const loading = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/prayers", async route => {
    await loading;
    await route.fulfill({ status: 503, json: { error: "Offline" } });
  }, { times: 1 });
  await page.goto("/community");
  await page.getByLabel(prayer).fill("A private draft.");
  await page.getByRole("button", { name: "Pray for others" }).click();
  await expect(page.getByText(/Loading prayer requests/)).toBeVisible();
  release();
  await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("No public prayer requests yet")).toBeVisible();
  await page.getByRole("button", { name: "Write a prayer request" }).click();
  await expect(page.getByLabel(prayer)).toHaveValue("A private draft.");
});
