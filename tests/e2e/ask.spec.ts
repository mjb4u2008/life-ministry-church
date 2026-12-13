import { expect, test } from "@playwright/test";

const answer = {
  scripture: { reference: "1 Peter 5:7", text: "Cast all your anxiety on Him, because He cares for you." },
  translation: "BSB", story: "Peter invites you to name your worry.", step: "Write down one concern.",
  exploreMore: [{ reference: "John 3:17", text: "A related reading." }], crisis: false,
};

test("Ask the Word opens from navigation and keeps the passage while following up", async ({ page, isMobile }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const requests: { message: string; history: { question: string; further: string[] }[] }[] = [];
  const shares: unknown[] = [];
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/events", route => route.fulfill({json: {events: []}}));
  await page.route("**/api/ask", async route => {
    requests.push(route.request().postDataJSON());
    if (requests.length === 3) await pending;
    return route.fulfill({json: requests.length === 1 ? answer : {
      ...answer, story: "A closer look " + requests.length, step: "", exploreMore: [],
    }});
  });
  await page.route("**/api/ask/share", route => {
    shares.push(route.request().postDataJSON());
    return route.fulfill({status: shares.length === 1 ? 503 : 201, json: {success: shares.length > 1}});
  });
  await page.goto("/welcome");
  if (isMobile) await page.getByRole("button", {name:"Open menu"}).click();
  const nav = page.getByRole("navigation", {name:isMobile ? "Mobile navigation" : "Main navigation"});
  await nav.getByRole("link", {name:"Ask the Word"}).click();
  await expect(page.getByRole("heading", {name:"Ask the Word", level:1})).toBeVisible();
  const button = (name:string) => page.getByRole("button", {name,exact:true}).last();
  await button("Worry").click();
  await button("Find a verse").click();
  await expect(page.getByText(/Cast all your anxiety/)).toBeVisible();
  await expect(page.getByText(answer.step)).toBeVisible();
  await page.getByText("Further reading").click();
  await expect(page.getByText("A related reading.")).toBeVisible();
  await button("Go deeper").click();
  await button("Ask a follow-up").click();
  await expect(page.getByText("A closer look 2")).toBeVisible();
  expect(requests[1].history[0].question).toBe(requests[0].message);
  expect(requests[1].history[0].further).toEqual(["John 3:17"]);
  await page.getByLabel("Continue the conversation").fill("Third question");
  await button("Ask a follow-up").click();
  await button("Share with Pastor Mike").click();
  const draft = page.getByRole("dialog").getByRole("textbox");
  await draft.fill("Finding peace");
  release();
  await expect(page.getByText("A closer look 3")).toBeVisible();
  await expect(draft).toHaveValue("Finding peace");
  expect(shares).toHaveLength(0);
  await button("Send topic").click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("confirm delivery");
  await expect(draft).toHaveValue("Finding peace");
  await button("Send topic").click();
  await expect(page.getByText("Shared with Pastor Mike")).toBeVisible();
  expect(shares[1]).toEqual({ topic: "Finding peace", scripture: "1 Peter 5:7" });
  expect(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  page.once("dialog", d => d.accept());
  await button("Start over").click();
  await expect(page.getByLabel("What’s on your heart?")).toHaveValue("");
  await expect(page.getByText(/Cast all your anxiety/)).toHaveCount(0);
});

test("a provider error retains the question for retry", async ({ page }) => {
  await page.route("**/api/ask", route => route.fulfill({status:503,json:{}}));
  await page.goto("/ask");
  await page.getByLabel("What’s on your heart?").fill("Where do I turn?");
  await page.getByRole("button", {name:"Find a verse"}).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Please try again");
  await expect(page.getByLabel("What’s on your heart?")).toHaveValue("Where do I turn?");
});
