import { expect, test } from "@playwright/test";
import { backup, demoData } from "../../src/model";
import { navigate, openBackups } from "./navigation";

test.use({ timezoneId: "UTC" });

test("Overview shows independent drink activity at phone width and offline", async ({
  page,
  context,
}, testInfo) => {
  test.setTimeout(90_000);
  const start = new Date("2027-01-04T20:00:00Z");
  await page.clock.setFixedTime(start);
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page
    .getByRole("button", { name: "Take a look with sample data" })
    .click();

  const activity = page.getByRole("region", { name: "Recent drink activity" });
  const scene = page.locator(".sailing-scene");
  const cue = scene.getByRole("img", { name: "Consider a water break" });
  const alexPortrait = scene.getByRole("figure", { name: /^Alex/ });
  const cardGap = async () => {
    const hero = (await page.locator(".hero-with-scene").boundingBox())!;
    const card = (await activity.boundingBox())!;
    return card.y - (hero.y + hero.height);
  };
  const sailor = (name: string) =>
    activity.getByRole("listitem").filter({
      has: page.getByRole("heading", { name, exact: true }),
    });
  const alex = sailor("Alex");
  const sam = sailor("Sam");
  const units = (row: typeof alex) => row.locator(".recent-drink-label strong");
  const red = alex.locator(".alcoholic .recent-drink-track > div");
  const blue = alex.locator(".nonalcoholic .recent-drink-track > div");
  await expect(units(alex)).toHaveText(["0", "0"]);
  await expect(units(sam)).toHaveText(["0", "0"]);
  await expect(cue).toHaveCount(0);
  expect(await cardGap()).toBeCloseTo(16, 0);
  await expect(red).toHaveAttribute("style", "width: 0%;");
  await expect(blue).toHaveAttribute("style", "width: 0%;");
  await expect(activity).toHaveAccessibleDescription(
    /Water doesn’t cancel alcohol/,
  );
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);

  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  const openLog = () =>
    page.getByRole("button", { name: "Log a drink", exact: true }).click();
  const search = page.getByRole("searchbox", { name: "Search drinks" });
  await openLog();
  await search.fill("water");
  await expect(
    page.getByRole("button", { name: "Select Water (plain)", exact: true }),
  ).toContainText("$0.00");
  await expect(
    page.getByRole("button", {
      name: "Select Cocolove Coconut Water",
      exact: true,
    }),
  ).toContainText("$4.95");
  await page.getByRole("button", { name: "Close dialog", exact: true }).click();
  await context.setOffline(true);

  const log = async (name: string, date?: string) => {
    await openLog();
    await page
      .getByRole("combobox", { name: "For whom?", exact: true })
      .selectOption({ label: "Alex" });
    if (date) await page.getByLabel("Date", { exact: true }).fill(date);
    if (name === "Water (plain)") {
      await page
        .getByRole("combobox", { name: "Where?", exact: true })
        .selectOption({ label: "Bionic Bar" });
    }
    await search.fill(name);
    if (name === "Water (plain)") {
      await page.getByText("Filters", { exact: true }).click();
      await page.getByLabel("At this venue", { exact: true }).check();
    }
    await page
      .getByRole("button", { name: `Select ${name}`, exact: true })
      .click();
    if (name === "Water (plain)") {
      await expect(
        page.getByLabel("Menu price · USD", { exact: true }),
      ).toHaveValue("0.00");
      await expect(
        page.getByLabel("Covered by package · USD", { exact: true }),
      ).toHaveValue("0.00");
    }
    await page.getByRole("button", { name: "Save drink", exact: true }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  };

  await log("Piña Colada");
  await expect(units(alex)).toHaveText(["1", "0"]);
  await expect(red).toHaveAttribute("style", "width: 25%;");
  await expect(alex.getByText("Consider a water break.")).toHaveCount(0);
  await expect(alexPortrait.locator(".character-portrait")).toHaveAttribute(
    "data-mood",
    "cheerful",
  );
  await expect(cue).toHaveCount(0);

  await page.setViewportSize({ width: 390, height: 844 });
  expect(await cardGap()).toBeCloseTo(16, 0);
  await page.getByRole("button", { name: "Dismiss celebration" }).click();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: testInfo.outputPath("recent-drinks-overview-mobile.png"),
    fullPage: true,
    animations: "disabled",
  });

  await activity.screenshot({
    path: testInfo.outputPath("drink-activity-0-min.png"),
  });

  await page.emulateMedia({ reducedMotion: "no-preference" });
  const hello = alexPortrait.getByRole("button", { name: "Say hello to Alex" });
  await hello.press("Enter");
  await expect(hello.locator(".sailor-blink")).toHaveCSS(
    "animation-name",
    "sailor-wink",
  );
  await expect(hello.locator(".sailor-blink g:last-child")).toHaveCSS(
    "visibility",
    "hidden",
  );
  await page.emulateMedia({ reducedMotion: "reduce" });

  await page.clock.setFixedTime(new Date("2027-01-04T20:30:00Z"));
  await page.evaluate(() =>
    document.dispatchEvent(new Event("visibilitychange")),
  );
  await expect(red).toHaveAttribute("style", "width: 12.5%;");
  await expect(units(alex)).toHaveText(["0.5", "0"]);
  await activity.screenshot({
    path: testInfo.outputPath("drink-activity-30-min.png"),
  });
  const redBeforeWater = await red.getAttribute("style");
  await log("Water (plain)");
  await expect(units(alex)).toHaveText(["0.5", "1"]);
  await expect(red).toHaveAttribute("style", redBeforeWater!);
  await expect(blue).toHaveAttribute("style", "width: 25%;");
  await expect(alex.getByText("Consider a water break.")).toHaveCount(0);
  await expect(cue).toHaveCount(0);
  await expect(units(sam)).toHaveText(["0", "0"]);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(units(alex)).toHaveText(["0.5", "1"]);
  await expect(units(sam)).toHaveText(["0", "0"]);
  await activity.screenshot({
    path: testInfo.outputPath("recent-drinks-mobile.png"),
  });

  await navigate(page, "Drink log");
  const water = page.locator(".log-with-actions").filter({
    has: page.getByRole("heading", { name: "Water (plain)", exact: true }),
  });
  await water.locator(".log-row").first().click();
  await page
    .getByRole("combobox", { name: "For whom?", exact: true })
    .selectOption({ label: "Sam" });
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await navigate(page, "Overview");
  await expect(units(alex)).toHaveText(["0.5", "0"]);
  await expect(units(sam)).toHaveText(["0", "1"]);
  await expect(cue).toHaveCount(0);

  await navigate(page, "Drink log");
  await water
    .getByRole("button", { name: "Delete Water (plain)" })
    .first()
    .click();
  await page.getByRole("button", { name: "Yes", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await navigate(page, "Overview");
  await expect(units(sam)).toHaveText(["0", "0"]);

  await page.clock.setFixedTime(new Date("2027-01-04T21:00:00Z"));
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(units(alex)).toHaveText(["0", "0"]);
  await expect(red).toHaveAttribute("style", "width: 0%;");

  await expect(cue).toHaveCount(0);
  await activity.screenshot({
    path: testInfo.outputPath("drink-activity-60-min.png"),
  });

  await page.clock.setFixedTime(new Date("2027-01-04T23:30:00Z"));
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await log("Piña Colada", "2027-01-03");
  await expect(units(alex)).toHaveText(["0", "0"]);
  await log("Water (plain)");
  await page.clock.setFixedTime(new Date("2027-01-05T00:00:00Z"));
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(units(alex)).toHaveText(["0", "0.5"]);
  await expect(blue).toHaveAttribute("style", "width: 12.5%;");
});

test("high activity stays measurable and one blue log leaves the cue active", async ({
  page,
  context,
}, testInfo) => {
  test.setTimeout(60_000);
  const start = Date.parse("2027-01-04T20:00:00Z");
  await page.clock.install({ time: start - 60_000 });
  await page.clock.pauseAt(start);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page
    .getByRole("button", { name: "Take a look with sample data" })
    .click();
  const sample = demoData();
  const sailing = sample.sailings[0];
  sailing.start = "2027-01-02";
  sailing.end = "2027-01-08";
  const alex = sample.travelers[0];
  const red = sample.entries.find((entry) => entry.category === "Cocktail")!;
  const blue = sample.drinks.find((drink) => drink.category === "Water")!;
  sample.entries = Array.from({ length: 15 }, (_, index) => ({
    ...red,
    id: `synthetic-red-${index}`,
    travelerId: alex.id,
    sailingDate: "2027-01-04",
    time: new Date(start).toISOString(),
  }));
  sample.entries.push({
    ...sample.entries[0],
    id: "synthetic-blue",
    drinkId: blue.id,
    name: blue.name,
    category: blue.category,
    priceCents: blue.priceCents!,
    coveredCents: 0,
  });
  await openBackups(page);
  await page.getByLabel("Choose JSON backup").setInputFiles({
    name: "synthetic-wonder.json",
    mimeType: "application/json",
    buffer: Buffer.from(backup(sample)),
  });
  await page
    .getByRole("button", { name: "Replace journal with this backup" })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  const activity = page.getByRole("region", { name: "Recent drink activity" });
  const units = activity.locator(".recent-drink-label strong");
  const redFill = activity
    .locator(".alcoholic .recent-drink-track > div")
    .first();
  const cue = page.getByRole("img", { name: "Consider a water break" });
  await expect(units).toHaveText(["15", "1", "0", "0"]);
  await expect(redFill).toHaveAttribute("style", "width: 100%;");
  await expect(cue).toBeVisible();
  await activity.screenshot({
    path: testInfo.outputPath("drink-activity-high-0-min.png"),
  });
  await page.clock.fastForward(30 * 60_000);
  await expect(units).toHaveText(["14.5", "0.5", "0", "0"]);
  await expect(redFill).toHaveAttribute("style", /width: 96\.66\d+%/);
  await expect(cue).toBeVisible();
  await activity.screenshot({
    path: testInfo.outputPath("drink-activity-high-30-min.png"),
  });

  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  await expect(units).toHaveText(["14.5", "0.5", "0", "0"]);
  await page.clock.fastForward(3.5 * 60 * 60_000);
  await expect(units).toHaveText(["11", "0", "0", "0"]);
  await expect(cue).toBeVisible();
});

test("Wonder finds packaged drinks offline and clears the cue at the episode threshold", async ({
  page,
  context,
}, testInfo) => {
  test.setTimeout(90_000);
  await page.clock.setFixedTime(new Date("2027-01-04T20:00:00Z"));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page
    .getByRole("button", { name: "Take a look with sample data" })
    .click();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);

  const openLog = () =>
    page.getByRole("button", { name: "Log a drink", exact: true }).click();
  const search = page.getByRole("searchbox", { name: "Search drinks" });
  const where = page.getByRole("combobox", { name: "Where?", exact: true });
  const price = page.getByLabel("Menu price · USD", { exact: true });
  const cue = page.getByRole("img", { name: "Consider a water break" });
  const activity = page.getByRole("region", { name: "Recent drink activity" });
  const units = activity
    .getByRole("listitem")
    .first()
    .locator(".recent-drink-label strong");
  const select = (name: string) =>
    page.getByRole("button", { name: `Select ${name}`, exact: true });
  const save = async () => {
    await page.getByRole("button", { name: "Save drink", exact: true }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  };
  const logRed = async () => {
    await openLog();
    await page
      .getByRole("combobox", { name: "For whom?", exact: true })
      .selectOption({ label: "Alex" });
    await where.selectOption({ label: "Bionic Bar" });
    await search.fill("Piña Colada");
    await select("Piña Colada").click();
    await save();
  };

  await logRed();
  await expect(units).toHaveText(["1", "0"]);
  await expect(cue).toHaveCount(0);

  await openLog();
  await expect(where.locator("option:checked")).toHaveText("Bionic Bar");
  await where.selectOption({ label: "Perfect Day at CocoCay" });
  await search.fill("water");
  await page.getByText("Filters", { exact: true }).click();
  await page
    .getByRole("combobox", { name: "Drink category" })
    .selectOption("Water");
  await page.getByLabel("At this venue", { exact: true }).check();
  await expect(select("Water (plain)")).toContainText("$0.00");
  await expect(select("Bottled water")).toContainText("$3.50");
  await expect(select("Bottled water")).toContainText(
    "Reference estimate before gratuity",
  );
  await expect(select("Cocolove Coconut Water")).toBeVisible();
  await search.fill("bottled water");
  await expect(select("Water (plain)")).toHaveCount(0);
  await expect(select("Bottled sparkling water")).toBeVisible();
  await page.getByRole("dialog").screenshot({
    path: testInfo.outputPath("bottled-water-search-mobile.png"),
  });
  await select("Bottled water").click();
  await expect(where.locator("option:checked")).toHaveText(
    "Perfect Day at CocoCay",
  );
  await expect(price).toHaveValue("3.50");
  await expect(price).toHaveJSProperty("required", true);
  await price.fill("3.25");
  await expect(
    page.getByLabel("Covered by package · USD", { exact: true }),
  ).toHaveValue("3.25");
  await page.getByText("Coverage & notes (optional)", { exact: true }).click();
  await page
    .getByLabel("Covered by package · USD", { exact: true })
    .fill("3.25");
  await save();
  await expect(units).toHaveText(["1", "1"]);

  await logRed();
  await expect(units).toHaveText(["2", "1"]);
  await expect(cue).toHaveCount(0);
  await activity.screenshot({
    path: testInfo.outputPath("drink-activity-2-to-1-mobile.png"),
  });

  await logRed();
  await expect(units).toHaveText(["3", "1"]);
  await expect(cue).toBeVisible();

  await openLog();
  const beach = "Royal Beach Club Paradise Island (Nassau)";
  await where.selectOption({ label: beach });
  await search.fill("Powerade");
  await page.getByText("Filters", { exact: true }).click();
  await page
    .getByRole("combobox", { name: "Drink category" })
    .selectOption("Soft drink");
  await page.getByLabel("At this venue", { exact: true }).check();
  await expect(select("Powerade")).toContainText("$4.50");
  await expect(select("Powerade")).toContainText(
    "Reference estimate before gratuity",
  );
  await page
    .getByRole("dialog")
    .screenshot({ path: testInfo.outputPath("powerade-search-mobile.png") });
  await select("Powerade").click();
  await expect(where.locator("option:checked")).toHaveText(beach);
  await expect(price).toHaveValue("4.50");
  await price.fill("4.25");
  await expect(
    page.getByLabel("Covered by package · USD", { exact: true }),
  ).toHaveValue("0.00");
  await save();
  await expect(units).toHaveText(["3", "2"]);
  await expect(cue).toHaveCount(0);

  await page.reload();
  await expect(units).toHaveText(["3", "2"]);
  await expect(cue).toHaveCount(0);
  await navigate(page, "Drink log");
  await expect(
    page.locator(".log-row").filter({ hasText: "Powerade" }),
  ).toContainText(beach);
  await expect(
    page.locator(".log-row").filter({ hasText: "Bottled water" }),
  ).toContainText("Perfect Day at CocoCay");
});
