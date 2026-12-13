import { expect, type Page, test } from "@playwright/test";

const MEET_URL = "https://meet.google.com/abc-defg-hij";
const REPLAY_URL = "https://www.youtube.com/watch?v=life-message";

function gatheringPayload(
  state: "upcoming" | "joining" | "live" | "replay",
  service: "wednesday" | "sunday" = "wednesday",
) {
  const now = Date.now();
  const isWednesday = service === "wednesday";
  const seriesId = isWednesday ? "wednesday-word" : "sunday-worship";
  const seriesName = isWednesday ? "Wednesday Word" : "Sunday Worship";
  const startsAt = new Date(
    state === "upcoming"
      ? now + 3 * 86_400_000
      : state === "joining"
        ? now + 20 * 60_000
        : now - 15 * 60_000,
  );
  const endsAt = new Date(state === "replay" ? now - 5 * 60_000 : now + 75 * 60_000);
  const occurrence = {
    id: `${seriesId}:${startsAt.toISOString().slice(0, 10)}`,
    seriesId,
    localDate: startsAt.toISOString().slice(0, 10),
    startsAt: startsAt.toISOString(),
    endsAt: endsAt.toISOString(),
    status: state === "replay" ? "completed" : state === "live" ? "live" : "published",
    title:
      state === "live"
        ? isWednesday ? "Live Midweek Hope" : "Live Sunday Hope"
        : state === "replay"
          ? isWednesday ? "A Message to Remember" : "Sunday Grace"
          : isWednesday ? "Wisdom for Wednesday" : "Hope for Sunday",
    scripture: "James 1:5",
    description: "A practical word for everyday faith.",
    ...(state === "joining" || state === "live" ? { joinUrl: MEET_URL } : {}),
    ...(state === "replay" ? { replayUrl: REPLAY_URL } : {}),
  };

  return {
    series: [
      {
        id: seriesId,
        slug: seriesId,
        kind: service,
        name: seriesName,
        themeKey: service,
        schedule: {
          dayOfWeek: isWednesday ? 3 : 0,
          localTime: isWednesday ? "19:30" : "11:30",
          timezone: "America/New_York",
          durationMinutes: 90,
        },
      },
    ],
    featured: occurrence,
    upcoming: state === "upcoming" || state === "joining" ? [occurrence] : [],
    recent: state === "replay" ? [occurrence] : [],
    generatedAt: new Date(now).toISOString(),
  };
}

async function mockGatherings(
  page: Page,
  state: "upcoming" | "joining" | "live" | "replay",
  service: "wednesday" | "sunday" = "wednesday",
) {
  await page.route("**/api/content", (route) => route.fulfill({ json: { youtubeVideos: [] } }));
  await page.route("**/api/gatherings", (route) =>
    route.fulfill({ contentType: "application/json", json: gatheringPayload(state, service) }),
  );
  await page.route("**/api/prayers", (route) =>
    route.fulfill({ contentType: "application/json", json: { prayers: [] } }),
  );
  await page.route("**/api/testimonies", (route) =>
    route.fulfill({ contentType: "application/json", json: { testimonies: [] } }),
  );
  await page.route("**/api/daily-scripture", (route) =>
    route.fulfill({
      contentType: "application/json",
      json: {
        verse: "Be strong and courageous.",
        reference: "Joshua 1:9",
        reflection: "God is with you today.",
        date: "2030-08-14",
        generatedAt: "2030-08-14T12:00:00.000Z",
        isManualOverride: false,
      },
    }),
  );
}

test("gathering: homepage uses the canonical upcoming Wednesday", async ({ page }, testInfo) => {
  if (testInfo.project.name === "mobile-chrome") {
    await page.setViewportSize({ width: 320, height: 700 });
  }
  await mockGatherings(page, "upcoming");
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "Wisdom for Wednesday" })).toBeVisible();
  await expect(page.getByText("Wednesday Word", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Time until gathering")).toBeVisible();
  const reminder = page.getByRole("button", { name: /add wednesday to calendar/i });
  await expect(reminder).toBeVisible();
  const reminderBox = await reminder.boundingBox();
  const viewport = page.viewportSize();
  expect(reminderBox?.y).toBeGreaterThanOrEqual(0);
  expect((reminderBox?.y ?? 0) + (reminderBox?.height ?? 0)).toBeLessThanOrEqual(
    (viewport?.height ?? 0) - 16,
  );
  await expect(page.getByText("No public prayer requests have been shared yet.")).toBeVisible();
  await expect(page.getByText("Sarah M.")).toHaveCount(0);

  const hasHorizontalOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(hasHorizontalOverflow).toBe(false);
});

test("gathering: Watch shows a live Meet action from the canonical payload", async ({ page }, testInfo) => {
  if (testInfo.project.name === "mobile-chrome") {
    await page.setViewportSize({ width: 320, height: 700 });
  }
  await mockGatherings(page, "live");
  await page.goto("/watch");

  await expect(page.getByRole("heading", { name: "Live Midweek Hope" })).toBeVisible();
  await expect(page.getByText("Live now", { exact: true })).toBeVisible();
  const join = page.getByRole("link", { name: /join wednesday now/i });
  await expect(join).toHaveAttribute(
    "href",
    MEET_URL,
  );
  const joinBox = await join.boundingBox();
  expect((joinBox?.y ?? 0) + (joinBox?.height ?? 0)).toBeLessThanOrEqual(
    page.viewportSize()?.height ?? 0,
  );
  await expect(page.getByText("Finding Rest in Restless Times")).toHaveCount(0);
});

test("gathering: Watch shows a real replay and no fabricated archive", async ({ page }) => {
  await mockGatherings(page, "replay");
  await page.goto("/watch");

  await expect(page.getByRole("heading", { name: "A Message to Remember" })).toBeVisible();
  await expect(page.getByText("Latest message", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: /watch wednesday’s message/i })).toHaveAttribute(
    "href",
    REPLAY_URL,
  );
  await expect(
    page.getByText("No additional message recordings have been published yet."),
  ).toBeVisible();
});

test("gathering: every homepage phase stays explicit and reachable on narrow screens", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile-chrome", "Narrow viewport matrix runs once");

  let state: "upcoming" | "joining" | "live" | "replay" = "live";
  let service: "wednesday" | "sunday" = "wednesday";
  await page.route("**/api/content", (route) => route.fulfill({ json: { youtubeVideos: [] } }));
  await page.route("**/api/gatherings", (route) =>
    route.fulfill({ contentType: "application/json", json: gatheringPayload(state, service) }),
  );
  await page.route("**/api/prayers", (route) =>
    route.fulfill({ contentType: "application/json", json: { prayers: [] } }),
  );
  await page.route("**/api/testimonies", (route) =>
    route.fulfill({ contentType: "application/json", json: { testimonies: [] } }),
  );
  await page.route("**/api/daily-scripture", (route) =>
    route.fulfill({ contentType: "application/json", json: {} }),
  );

  const assertPrimaryAction = async (name: RegExp) => {
    const action = page.getByRole("link", { name }).or(page.getByRole("button", { name }));
    await expect(action).toBeVisible();
    const box = await action.boundingBox();
    // Measure the layout size. The entrance translation adds fractional rounding to the viewport box.
    expect(await action.evaluate(element => (element as HTMLElement).offsetHeight)).toBeGreaterThanOrEqual(52);
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(
      (page.viewportSize()?.height ?? 0) - 16,
    );
    const fontSize = await action.evaluate((element) =>
      Number.parseFloat(getComputedStyle(element).fontSize),
    );
    expect(fontSize).toBeGreaterThanOrEqual(16);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth),
    ).toBe(false);
  };

  const assertVisibleStatus = async (text: string, name: string) => {
    const status = page.getByTestId("gathering-visible-status");
    await expect(status.getByText(text, { exact: true })).toBeVisible();
    await expect(status.getByText(name, { exact: true })).toBeVisible();
    const box = await status.boundingBox();
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(
      page.viewportSize()?.height ?? 0,
    );
  };

  for (const width of [320, 390, 430]) {
    await page.setViewportSize({ width, height: width === 320 ? 700 : 844 });

    state = "live";
    service = "wednesday";
    await page.goto("/");
    await expect(page.getByText("Live now", { exact: true })).toBeVisible();
    await assertVisibleStatus("Live now", "Wednesday Word");
    await assertPrimaryAction(/join wednesday now/i);

    state = "joining";
    await page.reload();
    await expect(page.getByText("The room is open", { exact: true })).toBeVisible();
    await assertVisibleStatus("The room is open", "Wednesday Word");
    await assertPrimaryAction(/join wednesday now/i);

    state = "replay";
    await page.reload();
    await expect(page.getByText("Latest message", { exact: true })).toBeVisible();
    await assertVisibleStatus("Latest message", "Wednesday Word");
    await assertPrimaryAction(/watch wednesday’s message/i);

    state = "upcoming";
    service = "sunday";
    await page.reload();
    await expect(page.getByRole("heading", { name: "Hope for Sunday" })).toBeVisible();
    await assertVisibleStatus("Next gathering", "Sunday Worship");
    await assertPrimaryAction(/add sunday to calendar/i);
  }
});

function weeklyFixture() {
  const wed = gatheringPayload("upcoming");
  const sun = gatheringPayload("upcoming", "sunday");
  const wednesday = { ...wed.featured, startsAt: "2030-08-14T23:30:00.000Z", endsAt: "2030-08-15T01:30:00.000Z", localDate: "2030-08-14", id: "wed-14" };
  const sunday = { ...sun.featured, startsAt: "2030-08-18T15:30:00.000Z", endsAt: "2030-08-18T17:30:00.000Z", localDate: "2030-08-18", id: "sun-18" };
  return { ...wed, series: [...sun.series, ...wed.series], featured: wednesday, upcoming: [wednesday, sunday] };
}

test("day switch keeps the selected topic and downloads that date without the room", async ({ page }) => {
  await mockGatherings(page, "upcoming");
  const schedule = weeklyFixture();
  await page.route("**/api/gatherings", (route) => route.fulfill({ json: schedule }));
  await page.clock.install({ time: new Date("2030-08-14T21:00:00Z") });
  await page.goto("/");
  const wed = page.getByRole("button", { name: "Wednesday", exact: true });
  const sun = page.getByRole("button", { name: "Sunday", exact: true });
  await expect(wed).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(/7:30 PM EDT/)).toBeVisible();
  await sun.focus();
  await page.keyboard.press("Enter");
  await expect(sun).toHaveAttribute("aria-pressed", "true");
  await page.clock.fastForward(31000);
  await expect(page.getByText(/11:30 AM EDT/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Hope for Sunday" })).toBeVisible();
  await page.getByText("About this message").click();
  await expect(page.getByText("A practical word for everyday faith.")).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Add Sunday to calendar" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("life-2030-08-18.ics");
  const contents = await (await file.createReadStream()).toArray();
  const text = Buffer.concat(contents).toString().replace(/\r\n /g, "");
  expect(text).toContain("DTSTART:20300818T153000Z");
  expect(text).toContain("TRIGGER:-PT30M");
  expect(text).toContain("/watch?session=sunday&date=2030-08-18");
  expect(text).not.toContain("meet.google.com");
  await wed.click();
  await expect(page.getByRole("heading", { name: "Wisdom for Wednesday" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
});

test("room opens, goes live and advances to Sunday even if refresh fails", async ({ page }) => {
  await mockGatherings(page, "upcoming");
  const schedule = weeklyFixture();
  let offline = false;
  await page.route("**/api/gatherings", (route) => offline ? route.fulfill({status: 503}) : route.fulfill({json: schedule}));
  await page.clock.install({ time: new Date("2030-08-14T22:59:54Z") });
  await page.goto("/");
  await expect(page.getByRole("timer")).toBeVisible();
  await expect(page.getByRole("link", { name: /join wednesday now/i })).toHaveCount(0);
  schedule.featured.joinUrl = MEET_URL;
  await page.clock.fastForward(8000);
  await expect(page.getByText("The room is open")).toBeVisible();
  await expect(page.getByRole("link", { name: /join wednesday now/i })).toHaveAttribute("href", MEET_URL);
  await page.clock.fastForward(30 * 60000);
  await expect(page.getByText("Live now", { exact: true })).toBeVisible();
  offline = true;
  await page.clock.fastForward(115 * 60000);
  await expect(page.getByText(/Showing the last available schedule/)).toBeVisible();
  await page.clock.fastForward(6 * 60000);
  await expect(page.getByRole("heading", { name: "Hope for Sunday" })).toBeVisible();
  await expect(page.getByRole("timer")).toBeVisible();
  await expect(page.locator('a[href*="meet.google.com"]')).toHaveCount(0);
});

test("a dated watch link selects the right week, and the archive survives a failed schedule", async ({ page }) => {
  const schedule = weeklyFixture();
  schedule.upcoming.push({...schedule.featured, id: "wed-21", title: "Another Wednesday", localDate:"2030-08-21",
    startsAt:"2030-08-21T23:30:00.000Z", endsAt:"2030-08-22T01:30:00.000Z"});
  await page.route("**/api/content", (r) => r.fulfill({ json:{youtubeVideos:[{id:"lesson",title:"Archived lesson",url:REPLAY_URL}]}}));
  await page.route("**/api/gatherings", (r) => r.fulfill({json:schedule}));
  await page.goto("/watch?session=wednesday&date=2030-08-21");
  await expect(page.locator("#next-gathering")).toContainText("Another Wednesday");
  await page.route("**/api/gatherings", (r) => r.fulfill({status:503}));
  await page.reload();
  await expect(page.locator("#next-gathering").getByRole("alert")).toContainText("Schedule temporarily unavailable");
  await expect(page.getByRole("link",{name:/Archived lesson/})).toHaveAttribute("href",REPLAY_URL);
});

test("the pastor’s complete topic leaves room to join from a small phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await mockGatherings(page, "live", "sunday");
  const live = gatheringPayload("live", "sunday");
  const schedule = weeklyFixture();
  await page.route("**/api/gatherings", route => route.fulfill({
    json: { ...schedule, featured: live.featured, upcoming: [schedule.featured] },
  }));
  for (const title of [
    "Speak Now!!! And Forever Hold His Peace! — Part II",
    "Walking with God through every season of life, trusting His promises and finding peace in the middle of uncertainty — Part II".slice(0, 120),
  ]) {
    live.featured.title = title;
    live.featured.scripture = "Galatians 2:20; 2 Corinthians 4:13";
    await page.goto("/");
    await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const join = page.getByRole("link", { name: /join sunday now/i });
    await expect(join).toBeInViewport({ ratio: 1 });
    await expect(join).toHaveAttribute("href", MEET_URL);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  }
});

test("waves respect reduced motion, manual pause and the selected session", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await mockGatherings(page, "upcoming");
  await page.route("**/api/gatherings", route => route.fulfill({ json: weeklyFixture() }));
  const video = page.locator(".shore-scene video");
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Play waves" })).toBeVisible();
  await expect(video).not.toHaveAttribute("src");
  await page.getByRole("button", { name: "Play waves" }).click();
  await expect(video).toHaveAttribute("src", "/video/wednesday.mp4");
  await expect(video).toHaveJSProperty("muted", true);
  await expect.poll(() => video.evaluate(el => (el as HTMLVideoElement).currentTime)).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Pause waves" }).click();
  await expect(video).toHaveJSProperty("paused", true);
  await page.getByRole("button", { name: "Sunday", exact: true }).click();
  await expect(video).not.toHaveAttribute("src");
  await page.getByRole("button", { name: "Play waves" }).click();
  await expect(video).toHaveAttribute("src", "/video/sunday.mp4");
  await expect.poll(() => video.evaluate(el => (el as HTMLVideoElement).currentTime)).toBeGreaterThan(0);
});

test("music is opt-in and stops before joining the room", async ({ page }) => {
  await mockGatherings(page, "live", "sunday");
  await page.goto("/");
  const music = page.locator("header audio");
  const join = page.getByRole("link", { name: /join sunday now/i });
  await expect(join).toBeVisible();
  await expect(music).toHaveJSProperty("paused", true);
  await page.getByRole("button", { name: "Play ambient music" }).click();
  await expect.poll(() => music.evaluate(el => (el as HTMLAudioElement).currentTime)).toBeGreaterThan(0);
  await expect(page.getByRole("button", { name: "Pause ambient music" })).toBeVisible();
  // Exercise the link's real click handler without opening a real room.
  await join.evaluate(el => el.addEventListener("click", event => event.preventDefault(), { once: true }));
  await join.click();
  await expect(music).toHaveJSProperty("paused", true);
});
