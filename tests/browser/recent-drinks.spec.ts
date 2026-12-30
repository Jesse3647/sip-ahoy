import { expect, test } from "@playwright/test";
import { navigate } from "./navigation";

test.use({ timezoneId: "UTC" });

test("Overview shows independent drink activity at phone width and offline", async ({
  page,
  context,
}, testInfo) => {
  test.setTimeout(60_000);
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
  const counts = (row: typeof alex) =>
    row.locator(".recent-drink-label strong");
  const red = alex.locator(".alcoholic .recent-drink-track > div");
  const blue = alex.locator(".nonalcoholic .recent-drink-track > div");
  await expect(counts(alex)).toHaveText(["0", "0"]);
  await expect(counts(sam)).toHaveText(["0", "0"]);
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
    await search.fill(name);
    if (name === "Water (plain)") {
      await page
        .getByRole("combobox", { name: "Where?", exact: true })
        .selectOption({ label: "Bionic Bar" });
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
  await expect(counts(alex)).toHaveText(["1", "0"]);
  await expect(red).toHaveAttribute("style", "width: 25%;");
  await expect(alex.getByText("Consider a water break.")).toBeVisible();
  await expect(
    alexPortrait.getByRole("img", { name: "Consider a water break" }),
  ).toBeVisible();
  await expect(alexPortrait.locator(".character-portrait")).toHaveAttribute(
    "data-mood",
    "cheerful",
  );
  await expect(cue).toHaveCount(1);
  await expect(cue).toHaveCSS("animation-name", "none");

  await page.setViewportSize({ width: 390, height: 844 });
  expect(await cardGap()).toBeCloseTo(16, 0);
  await page.getByRole("button", { name: "Dismiss celebration" }).click();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: testInfo.outputPath("recent-drinks-overview-mobile.png"),
    fullPage: true,
    animations: "disabled",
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

  await page.clock.setFixedTime(new Date("2027-01-04T21:00:00Z"));
  await page.evaluate(() =>
    document.dispatchEvent(new Event("visibilitychange")),
  );
  await expect(red).toHaveAttribute("style", /width: 16\.66\d+%/);
  const redBeforeWater = await red.getAttribute("style");
  await log("Water (plain)");
  await expect(counts(alex)).toHaveText(["1", "1"]);
  await expect(red).toHaveAttribute("style", redBeforeWater!);
  await expect(blue).toHaveAttribute("style", "width: 25%;");
  await expect(alex.getByText("Consider a water break.")).toHaveCount(0);
  await expect(cue).toHaveCount(0);
  await expect(counts(sam)).toHaveText(["0", "0"]);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(counts(alex)).toHaveText(["1", "1"]);
  await expect(counts(sam)).toHaveText(["0", "0"]);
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
  await expect(counts(alex)).toHaveText(["1", "0"]);
  await expect(counts(sam)).toHaveText(["0", "1"]);

  await navigate(page, "Drink log");
  await water
    .getByRole("button", { name: "Delete Water (plain)" })
    .first()
    .click();
  await page.getByRole("button", { name: "Yes", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await navigate(page, "Overview");
  await expect(counts(sam)).toHaveText(["0", "0"]);

  await page.clock.setFixedTime(new Date("2027-01-04T23:00:00Z"));
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(counts(alex)).toHaveText(["0", "0"]);
  await expect(red).toHaveAttribute("style", "width: 0%;");

  await log("Piña Colada", "2027-01-03");
  await expect(counts(alex)).toHaveText(["0", "0"]);
  await log("Water (plain)");
  await page.clock.setFixedTime(new Date("2027-01-05T00:30:00Z"));
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(counts(alex)).toHaveText(["0", "1"]);
  await expect(blue).toHaveAttribute("style", "width: 12.5%;");
});
