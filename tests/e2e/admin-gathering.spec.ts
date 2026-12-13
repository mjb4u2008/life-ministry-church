import { expect, type Page, test } from "@playwright/test";
import { futureAdminToken } from "./helpers";

const TOKEN = futureAdminToken("admin-gathering");
const UPDATED_AT = "2030-08-01T12:00:00.000Z";

function gatheringStore(revision = 0) {
  return {
    schemaVersion: 1,
    revision,
    series: [
      {
        id: "sunday-worship",
        slug: "sunday-worship",
        kind: "sunday",
        name: "Sunday Worship",
        enabled: true,
        themeKey: "sunday",
        schedule: {
          dayOfWeek: 0,
          localTime: "11:30",
          timezone: "America/New_York",
          durationMinutes: 90,
        },
        defaultMeetUrl: "https://meet.google.com/sun-dayy-link",
        joinWindowMinutes: 30,
        updatedAt: UPDATED_AT,
      },
      {
        id: "wednesday-word",
        slug: "wednesday-word",
        kind: "wednesday",
        name: "Wednesday Word",
        enabled: false,
        themeKey: "wednesday",
        schedule: null,
        defaultMeetUrl: "",
        joinWindowMinutes: 30,
        updatedAt: UPDATED_AT,
      },
    ],
    occurrences: [],
    reminderDeliveries: [],
    updatedAt: UPDATED_AT,
  };
}

async function authenticate(page: Page) {
  await page.addInitScript(
    ({ token }) => localStorage.setItem("admin_token", token),
    { token: TOKEN },
  );
  await page.route("**/api/auth", (route) =>
    route.fulfill({ contentType: "application/json", json: { authenticated: true } }),
  );
}

async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(overflow).toBe(false);
}

test("admin-gathering: dashboard shows both weekly lanes and preserved tools", async ({
  page,
}, testInfo) => {
  if (testInfo.project.name === "mobile-chrome") {
    await page.setViewportSize({ width: 320, height: 700 });
  }
  await authenticate(page);
  await page.route("**/api/gatherings**", (route) =>
    route.fulfill({ contentType: "application/json", json: gatheringStore() }),
  );
  await page.goto("/admin");

  await expect(page.getByRole("heading", { name: "This Week", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Wednesday Word" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Sunday Worship" })).toBeVisible();
  await expect(page.getByRole("link", { name: /flyer generator/i })).toHaveAttribute(
    "href",
    "/admin/legacy?tab=flyer",
  );
  await expect(page.getByText("Pastoral care inbox")).toBeVisible();
  await expect(page.getByText("Events center")).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test("admin-gathering: Wednesday is one simple Eastern Time publish form", async ({
  page,
}, testInfo) => {
  if (testInfo.project.name === "mobile-chrome") {
    await page.setViewportSize({ width: 320, height: 700 });
  }
  await authenticate(page);
  let revision = 0;
  const writes: Array<Record<string, unknown>> = [];
  let sermonBannerCalls = 0;
  await page.route("**/api/sermon-banner", (route) => {
    sermonBannerCalls += 1;
    return route.fulfill({
      contentType: "application/json",
      json: { image: "must-not-run", mimeType: "image/png" },
    });
  });
  await page.route("**/api/gatherings**", async (route) => {
    if (route.request().method() === "PUT") {
      writes.push(route.request().postDataJSON());
      revision += 1;
    }
    await route.fulfill({ contentType: "application/json", json: gatheringStore(revision) });
  });
  await page.goto("/admin/gatherings/wednesday-word");

  await expect(page.getByRole("heading", { name: /prepare wednesday word/i })).toBeVisible();
  for (const label of [
    "Date",
    "Start time",
    "End time",
    "Message title",
    "Scripture",
    "Description",
  ]) {
    await expect(page.getByLabel(label)).toBeVisible();
  }
  await expect(page.getByLabel(/^Google Meet link/i)).toBeVisible();
  await expect(page.getByLabel(/Replay URL/i)).toBeVisible();
  await expect(page.getByText(/Eastern Time/i).first()).toBeVisible();
  await expect(page.getByText(/30 minutes before/i)).toBeVisible();
  await expect(page.getByLabel(/enabled/i)).toHaveCount(0);
  await expect(page.getByLabel(/^day$/i)).toHaveCount(0);
  await expect(page.getByLabel(/timezone/i)).toHaveCount(0);
  await expect(page.getByLabel(/duration/i)).toHaveCount(0);
  await expect(page.getByLabel(/join window|open join link/i)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Generate header" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Put on website" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Skip this gathering" })).toHaveCount(0);
  for (const oldAction of ["Save draft", "Publish", "Go live", "Complete", "Cancel gathering"]) {
    await expect(page.getByRole("button", { name: oldAction })).toHaveCount(0);
  }

  await page.getByLabel(/^Google Meet link/i).fill("https://meet.google.com/abc-defg-hij");
  await page.getByLabel("Date").fill("2030-08-14");
  await page.getByLabel("Start time").fill("19:00");
  await page.getByLabel("End time").fill("20:30");
  await page.getByLabel("Message title").fill("Midweek Wisdom");
  await page.getByLabel("Scripture").fill("James 1:5");
  await page.getByLabel("Description").fill("Ask God for wisdom in every season.");
  await page.getByRole("button", { name: "Put on website" }).click();

  await expect.poll(() => writes.length).toBe(1);
  expect(writes[0]).toMatchObject({
    operation: "publish-occurrence",
    expectedRevision: 0,
    series: {
      id: "wednesday-word",
      enabled: true,
      defaultMeetUrl: "https://meet.google.com/abc-defg-hij",
      joinWindowMinutes: 30,
      schedule: {
        dayOfWeek: 3,
        localTime: "19:00",
        timezone: "America/New_York",
        durationMinutes: 90,
      },
    },
    occurrence: {
      id: "wednesday-word:2030-08-14",
      startsAt: "2030-08-14T23:00:00.000Z",
      endsAt: "2030-08-15T00:30:00.000Z",
      status: "published",
      title: "Midweek Wisdom",
    },
  });
  expect(sermonBannerCalls).toBe(0);
  await expectNoHorizontalOverflow(page);
});

test("admin-gathering: Sunday header is explicit and delete is confirmed", async ({
  page,
}, testInfo) => {
  if (testInfo.project.name === "mobile-chrome") {
    await page.setViewportSize({ width: 320, height: 700 });
  }
  await authenticate(page);
  let revision = 0;
  const writes: Array<Record<string, unknown>> = [];
  const bannerRequests: Array<Record<string, unknown>> = [];
  await page.route("**/api/sermon-banner", async (route) => {
    bannerRequests.push(route.request().postDataJSON());
    await route.fulfill({
      contentType: "application/json",
      json: { image: "c2VybW9u", mimeType: "image/png" },
    });
  });
  await page.route("**/api/gatherings**", async (route) => {
    if (route.request().method() === "PUT") {
      writes.push(route.request().postDataJSON());
      revision += 1;
    }
    await route.fulfill({ contentType: "application/json", json: gatheringStore(revision) });
  });
  await page.goto("/admin/gatherings/sunday-worship");

  await expect(page.getByRole("button", { name: "Generate header" })).toBeVisible();
  await page.getByText("Schedule & links").click();
  await page.getByLabel("Date").fill("2030-08-18");
  await page.getByLabel("Message title").fill("Grace for Today");
  await page.getByLabel("Scripture").fill("2 Corinthians 12:9");
  expect(bannerRequests).toHaveLength(0);

  await page.getByRole("button", { name: "Put on website" }).click();
  await expect.poll(() => writes.length).toBe(1);
  expect(bannerRequests).toHaveLength(0);

  await page.getByRole("button", { name: "Generate header" }).click();
  await expect.poll(() => bannerRequests.length).toBe(1);
  expect(bannerRequests[0]).toEqual({
    title: "Grace for Today",
    scripture: "2 Corinthians 12:9",
  });
  await expect(page.getByRole("button", { name: /download (?:header|banner)/i })).toBeVisible();

  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Skip this gathering" }).click();
  await expect.poll(() => writes.length).toBe(2);
  expect(writes[1]).toEqual({
    operation: "delete-occurrence",
    expectedRevision: 1,
    occurrenceId: "sunday-worship:2030-08-18",
  });
  await expectNoHorizontalOverflow(page);
});

test("admin-gathering: a stale publish is recoverable", async ({ page }) => {
  await authenticate(page);
  await page.route("**/api/gatherings**", async (route) => {
    if (route.request().method() === "PUT") {
      await route.fulfill({
        status: 409,
        contentType: "application/json",
        json: { error: "Gatherings changed since they were loaded" },
      });
      return;
    }
    await route.fulfill({ contentType: "application/json", json: gatheringStore() });
  });
  await page.goto("/admin/gatherings/wednesday-word");

  await page.getByLabel("Message title").fill("Midweek Wisdom");
  await page.getByLabel(/^Google Meet link/i).fill("https://meet.google.com/abc-defg-hij");
  await page.getByRole("button", { name: "Put on website" }).click();

  await expect(page.getByText(/someone else changed this gathering/i)).toBeVisible();
  await expect(page.getByRole("button", { name: /reload latest/i })).toBeVisible();
});

test("admin-gathering: pinned legacy tab opens the preserved flyer generator", async ({
  page,
}) => {
  await authenticate(page);
  await page.route("**/api/gatherings**", (route) =>
    route.fulfill({ contentType: "application/json", json: gatheringStore() }),
  );
  await page.route("**/api/content", (route) =>
    route.fulfill({ contentType: "application/json", json: {} }),
  );
  await page.route("**/api/prayers", (route) =>
    route.fulfill({ contentType: "application/json", json: { prayers: [] } }),
  );
  await page.route("**/api/testimonies", (route) =>
    route.fulfill({ contentType: "application/json", json: { testimonies: [] } }),
  );
  await page.goto("/admin/legacy?tab=flyer");

  await expect(page.getByRole("heading", { name: "Flyer Generator" })).toBeVisible();
  await expect(page.getByText(/describe the flyer you want/i)).toBeVisible();
});

test("admin-gathering: publish a full Sunday topic on the automatic date and read it back", async ({ page }) => {
  await authenticate(page);
  const fixture = gatheringStore(3);
  const published: Array<Record<string, unknown>> = [];
  await page.route("**/api/gatherings**", async (route) => {
    if (route.request().method() === "PUT") {
      const body = route.request().postDataJSON();
      expect(body.operation).toBe("publish-occurrence");
      expect(body.expectedRevision).toBe(fixture.revision);
      expect(body.series.defaultMeetUrl).toBe(fixture.series[0].defaultMeetUrl);
      expect(body.series.schedule).toEqual(fixture.series[0].schedule);
      published.push(body.occurrence);
      fixture.revision++;
    }
    await route.fulfill({ json: { ...fixture, occurrences: published } });
  });

  await page.goto("/admin");
  await page.getByRole("link", { name: "Add topic" }).click();
  const title = "What it means to find shelter in a time of trouble";
  const scripture = "Psalm 46:1–3, Matthew 11:28–30, Philippians 4:6–7";
  const description = "Sometimes all we can pray is a single word. This week we’ll read together about the comfort God offers in those moments.";
  await expect(page.getByLabel("Date")).toBeHidden();
  await page.getByLabel("Message title").fill(title);
  await page.getByLabel("Scripture").fill(scripture);
  await page.getByLabel("Description").fill(description);
  await expect(page.getByRole("complementary")).toContainText(title);
  await page.getByRole("button", { name: "Put on website" }).click();
  await expect(page.getByRole("link", { name: "View on website" })).toHaveAttribute("href", "/watch?session=sunday");
  expect(published).toHaveLength(1);
  expect(published[0]).toMatchObject({ title, scripture, description });
  await page.reload();
  await expect(page.getByLabel("Message title")).toHaveValue(title);
  await expect(page.getByLabel("Scripture")).toHaveValue(scripture);
  await expect(page.getByLabel("Description")).toHaveValue(description);
  await expect(page.getByRole("button", { name: "Update website" })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test("admin-gathering: a future topic can be reopened without replacing this week's automatic date", async ({ page }) => {
  await authenticate(page);
  const fixture = gatheringStore(5);
  const published: Array<Record<string, unknown>> = [];
  await page.route("**/api/gatherings**", async (route) => {
    if (route.request().method() === "PUT") {
      published.push(route.request().postDataJSON().occurrence);
      fixture.revision++;
    }
    await route.fulfill({ json: { ...fixture, occurrences: published } });
  });
  await page.goto("/admin/gatherings/sunday-worship");
  await page.getByText("Schedule & links").click();
  const currentDate = await page.getByLabel("Date").inputValue();
  await page.getByLabel("Date").fill("2030-08-18");
  await page.getByLabel("Message title").fill("A week of hope");
  await expect(page.getByText(/saving creates a separate topic/i)).toBeVisible();
  await page.getByRole("button", { name: "Put on website" }).click();
  await expect(page.getByRole("link", { name: "View on website" })).toHaveAttribute("href", "/watch?session=sunday&date=2030-08-18");
  await page.reload();
  await expect(page.getByLabel("Date")).toHaveValue(currentDate);
  await page.getByRole("combobox").selectOption("sunday-worship:2030-08-18");
  await expect(page.getByLabel("Message title")).toHaveValue("A week of hope");
  await expectNoHorizontalOverflow(page);
});

test("copy a public dated invitation even when clipboard access is blocked", async ({ page }) => {
  await authenticate(page);
  await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
  await page.route("**/api/gatherings**", route => route.fulfill({ json: gatheringStore() }));
  await page.goto("/admin");
  await page.getByRole("button", { name: "Copy invitation" }).click();
  const invite = await page.getByLabel("Select and copy this invitation").inputValue();
  expect(invite).toContain("Sunday Worship");
  expect(invite).toMatch(/11:30 AM E[DS]T/);
  expect(invite).toMatch(/\/watch\?session=sunday&date=\d{4}-\d{2}-\d{2}/);
  expect(invite).not.toContain("meet.google.com");
  await expectNoHorizontalOverflow(page);
});

test("continue a series without changing the room, date or published content", async ({ page }) => {
  await authenticate(page);
  const old = {
    id: "previous", seriesId: "sunday-worship", status: "completed",
    title: "Finding hope", scripture: "Psalm 46", description: "A prayer for this week.",
    localDate: "2025-01-05", startsAt: "2025-01-05T16:30:00.000Z", endsAt: "2025-01-05T18:00:00.000Z",
    meetUrlOverride: "https://meet.google.com/old-room-abc", replayUrl: "https://youtu.be/old",
  };
  let writes = 0;
  await page.route("**/api/gatherings**", route => {
    if (route.request().method() !== "GET") writes++;
    return route.fulfill({ json: { ...gatheringStore(), occurrences: [
      old, { ...old, id: "removed", status: "cancelled", title: "Removed topic" },
    ] } });
  });
  await page.goto("/admin/gatherings/sunday-worship");
  const date = await page.getByLabel("Date", {exact:true}).inputValue();
  await page.getByText("Start from a past message").click();
  await expect(page.getByText("Removed topic")).toHaveCount(0);
  await page.getByRole("button", { name: /Finding hope/ }).click();
  await expect(page.getByLabel("Message title")).toHaveValue(old.title);
  await expect(page.getByLabel("Scripture")).toHaveValue(old.scripture);
  await expect(page.getByLabel("Description")).toHaveValue(old.description);
  await expect(page.getByLabel("Google Meet link")).toHaveValue(gatheringStore().series[0].defaultMeetUrl);
  await expect(page.getByLabel(/Replay URL/)).toHaveValue("");
  await expect(page.getByLabel("Date", {exact:true})).toHaveValue(date);
  page.once("dialog", d => d.dismiss());
  await page.getByRole("link", {name:"This Week"}).click();
  await expect(page.getByLabel("Message title")).toHaveValue(old.title);
  expect(writes).toBe(0);
  await expectNoHorizontalOverflow(page);
});
