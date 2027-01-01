import { expect, test } from "@playwright/test";
import { backup, demoData, type Data } from "../../src/model";
import { navigate, openBackups, openLog } from "./navigation";

test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  timezoneId: "UTC",
});

test("upgrades bottled drink suggestions and corrects saved coverage offline", async ({
  page,
  context,
}, testInfo) => {
  test.setTimeout(60_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const data = demoData();
  const [sailing] = data.sailings;
  const [alex, sam] = data.travelers;
  alex.limitCents = 400;
  alex.packagePricing = {
    basis: "day",
    amountCents: 6500,
    billedDays: 6,
    gratuityMode: "percent",
    gratuityRateBps: 1800,
    gratuityCents: null,
    otherFeesCents: 0,
    extras: [],
  };
  data.travelers.push(
    {
      ...sam,
      id: "soda-sailor",
      name: "Soda sailor",
      hasPackage: true,
      royalCaribbeanPackage: "classic-soda",
    },
    {
      ...sam,
      id: "refreshment-sailor",
      name: "Refreshment sailor",
      hasPackage: true,
      royalCaribbeanPackage: "refreshment",
    },
  );
  // Persist the IDs and values created by the pre-fix catalog for this ship ID.
  sailing.shipId = "legacy-ship";
  const water = {
    id: "log-legacy-ship-xzb7n-1lbzvmo",
    name: "Bottled water",
    category: "Water" as const,
    aliases: ["Bottled still water", "Water bottle", "Water (bottled)"],
  };
  const powerade = {
    id: "log-legacy-ship-xzb7n-1im5irm",
    name: "Powerade",
    category: "Soft drink" as const,
    aliases: ["Bottled Powerade", "Sports drink"],
  };
  const bar = { id: "legacy-bar", shipId: sailing.shipId, name: "Bionic Bar" };
  data.venues = [bar];
  data.drinks = [water, powerade].map((drink) => ({
    ...drink,
    shipId: sailing.shipId,
    priceCents: null,
    eligible: false,
    venuePrices: {},
    description:
      "Generic option. Confirm local availability, price and coverage.",
  }));
  const legacy = {
    ...data.entries[0],
    drinkId: water.id,
    name: water.name,
    category: water.category,
    venueId: bar.id,
    venueName: bar.name,
    priceCents: 325,
    coveredCents: 0,
    notes: "Original bottled water",
  };
  const manual = {
    ...legacy,
    id: data.entries[1].id,
    drinkId: powerade.id,
    name: powerade.name,
    category: powerade.category,
    priceCents: 475,
    coveredCents: 125,
    notes: "Original manual coverage",
  };
  data.entries = [legacy, manual];

  await page.clock.setFixedTime(new Date(sailing.end + "T16:00:00Z"));
  await page.goto("/");
  await openBackups(page);
  await page.getByLabel("Choose JSON backup").setInputFiles({
    name: "before-bottled-prices.json",
    mimeType: "application/json",
    buffer: Buffer.from(backup(data)),
  });
  await page
    .getByRole("button", { name: "Replace journal with this backup" })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();

  const coverage = page.getByLabel("Covered by package · USD", { exact: true });
  const price = page.getByLabel("Menu price · USD", { exact: true });
  const sailor = page.getByRole("combobox", { name: "For whom?", exact: true });
  const venue = page.getByRole("combobox", { name: "Where?", exact: true });
  const choose = async (query: string, name: string) => {
    await page.getByRole("searchbox", { name: "Search drinks" }).fill(query);
    const result = page.getByRole("button", {
      name: "Select " + name,
      exact: true,
    });
    await expect(result).toHaveCount(1);
    await result.click();
  };
  const save = async (label: string) => {
    await page.getByRole("button", { name: label, exact: true }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  };

  await openLog(page);
  await choose("500 ml bottled still water", water.name);
  await expect(price).toHaveValue("3.50");
  await expect(coverage).toHaveValue("3.50");
  await page.getByRole("button", { name: "Close dialog" }).click();

  await navigate(page, "Sailing & crew");
  await page.locator(".crew-card").filter({ hasText: alex.name }).click();
  const packageType = page.getByRole("combobox", {
    name: "Package type for bottled drink suggestions",
    exact: true,
  });
  await expect(packageType).toHaveValue("");
  await packageType.selectOption("deluxe");
  await save("Save sailor");

  await navigate(page, "Drink log");
  await page.locator(".log-row").filter({ hasText: water.name }).click();
  await expect(price).toHaveValue("3.25");
  await expect(coverage).toHaveValue("0.00");
  await sailor.selectOption({ label: sam.name });
  await expect(
    page.getByRole("button", { name: /Use suggested coverage/ }),
  ).toHaveCount(0);
  await expect(
    page.getByText("This sailor has no drink package."),
  ).toBeVisible();
  await sailor.selectOption({ label: alex.name });
  await venue.selectOption({ label: "Retail purchase" });
  await expect(
    page.getByRole("button", { name: /Use suggested coverage/ }),
  ).toHaveCount(0);
  await expect(
    page.getByText(/Separately charged purchases default to/),
  ).toBeVisible();
  await venue.selectOption({ label: bar.name });
  await expect(price).toHaveValue("3.25");
  const apply = page.getByRole("button", {
    name: "Use suggested coverage ($3.25)",
  });
  await apply.scrollIntoViewIfNeeded();
  await page.getByRole("dialog", { name: "Edit drink log" }).screenshot({
    path: testInfo.outputPath("bottled-water-correct-coverage-mobile.png"),
  });
  await apply.click();
  await expect(coverage).toHaveValue("3.25");
  await save("Save changes");

  await openLog(page);
  await choose("bottled powerade", powerade.name);
  await expect(price).toHaveValue("4.50");
  await expect(coverage).toHaveValue("4.00");
  for (const name of [sam.name, "Soda sailor", "Refreshment sailor"]) {
    await sailor.selectOption({ label: name });
    await expect(coverage).toHaveValue("0.00");
  }
  await choose("bottled still water", water.name);
  await expect(coverage).toHaveValue("3.50");
  await choose("sports drink", powerade.name);
  await sailor.selectOption({ label: alex.name });
  for (const name of [
    "Minibar",
    "Retail purchase",
    "Royal Beach Club Paradise Island (Nassau)",
  ]) {
    await venue.selectOption({ label: name });
    await expect(coverage).toHaveValue("0.00");
  }
  await venue.selectOption({ label: "Perfect Day at CocoCay" });
  await expect(coverage).toHaveValue("4.00");
  await page.getByText("Coverage & notes (optional)", { exact: true }).click();
  await coverage.scrollIntoViewIfNeeded();
  await page.getByRole("dialog", { name: "Log a drink" }).screenshot({
    path: testInfo.outputPath("powerade-reference-and-cap-mobile.png"),
  });
  await save("Save drink");

  await openLog(page);
  await page
    .getByRole("button", { name: "Recent Powerade", exact: true })
    .click();
  await expect(price).toHaveValue("4.50");
  await expect(coverage).toHaveValue("4.00");
  await page.getByText("Coverage & notes (optional)", { exact: true }).click();
  await coverage.fill("0.00");
  await price.fill("4.75");
  await venue.selectOption({ label: bar.name });
  await expect(coverage).toHaveValue("0.00");
  await expect(price).toHaveValue("4.75");
  await save("Save drink");

  await page.reload();
  await navigate(page, "Overview");
  const stats = page.getByRole("region", { name: "Sailing statistics" });
  await expect(stats.getByText("$17.25", { exact: true })).toBeVisible();
  await expect(stats.getByText("$8.50", { exact: true })).toBeVisible();
  const comparison = page
    .locator(".package-person")
    .filter({ hasText: alex.name });
  await expect(comparison).toContainText("$8.50 of $460.20 drink-only cost");
  const saved = await page.evaluate(
    () =>
      new Promise<Data>((resolve, reject) => {
        const db = indexedDB.open("sipahoy");
        db.onerror = () => reject(db.error);
        db.onsuccess = () => {
          const read = db.result
            .transaction("state")
            .objectStore("state")
            .get("current");
          read.onsuccess = () => resolve(read.result.data);
          read.onerror = () => reject(read.error);
        };
      }),
  );
  expect(saved.entries.find((entry) => entry.id === legacy.id)).toMatchObject({
    ...legacy,
    coveredCents: 325,
  });
  expect(saved.entries.find((entry) => entry.id === manual.id)).toEqual(manual);
  expect(saved.entries).toHaveLength(4);
  expect(
    saved.travelers.find((traveler) => traveler.id === alex.id)
      ?.royalCaribbeanPackage,
  ).toBe("deluxe");
  expect(
    saved.drinks.filter(
      (drink) => drink.id === water.id || drink.id === powerade.id,
    ),
  ).toHaveLength(2);
});

for (const menuPrice of [null, 450]) {
  test(`corrects legacy Powerade with ${menuPrice === null ? "a log-only price" : "a saved menu price"}`, async ({
    page,
  }, testInfo) => {
    test.setTimeout(60_000);
    await page.emulateMedia({ reducedMotion: "reduce" });
    const data = demoData();
    const [sailing] = data.sailings;
    const [alex] = data.travelers;
    sailing.shipId = "legacy-ship";
    const bar = {
      id: "legacy-bar",
      shipId: sailing.shipId,
      name: "Bionic Bar",
    };
    // Shape captured by logging Powerade in the pre-PR app, with and without
    // setting the price in Menus & prices before logging the $4.50 serving.
    const powerade = {
      id: "log-legacy-ship-xzb7n-1im5irm",
      shipId: sailing.shipId,
      name: "Powerade",
      description:
        "Generic option. Confirm local availability, price and coverage.",
      category: "Soft drink" as const,
      priceCents: menuPrice,
      priceSource: menuPrice === null ? undefined : ("user" as const),
      aliases: ["Bottled Powerade", "Sports drink"],
      eligible: false,
      venuePrices: {},
    };
    const old = {
      ...data.entries[0],
      drinkId: powerade.id,
      name: powerade.name,
      category: powerade.category,
      venueId: bar.id,
      venueName: bar.name,
      priceCents: 450,
      coveredCents: 0,
    };
    data.venues = [bar];
    data.drinks = [powerade];
    data.entries = [old];

    await page.clock.setFixedTime(new Date(sailing.end + "T16:00:00Z"));
    await page.goto("/");
    await openBackups(page);
    await page.getByLabel("Choose JSON backup").setInputFiles({
      name: "legacy-powerade.json",
      mimeType: "application/json",
      buffer: Buffer.from(backup(data)),
    });
    await page
      .getByRole("button", { name: "Replace journal with this backup" })
      .click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.reload();

    const price = page.getByLabel("Menu price · USD", { exact: true });
    const coverage = page.getByLabel("Covered by package · USD", {
      exact: true,
    });
    const useSuggestion = (amount: string) =>
      page.getByRole("button", {
        name: `Use suggested coverage (${amount})`,
        exact: true,
      });
    const close = page.getByRole("button", { name: "Close dialog" });
    const row = page.locator(".log-row").filter({ hasText: "Powerade" });
    await navigate(page, "Drink log");
    await row.click();
    await expect(price).toHaveValue("4.50");
    await expect(coverage).toHaveValue("0.00");
    await expect(useSuggestion("$4.50")).toBeVisible();
    await close.click();

    await navigate(page, "Sailing & crew");
    await page.locator(".crew-card").filter({ hasText: alex.name }).click();
    await page
      .getByRole("combobox", {
        name: "Package type for bottled drink suggestions",
      })
      .selectOption("deluxe");
    await page
      .getByRole("button", { name: "Save sailor", exact: true })
      .click();
    await expect(page.getByRole("dialog")).toHaveCount(0);

    await navigate(page, "Drink log");
    await row.click();
    const venue = page.getByRole("combobox", { name: "Where?", exact: true });
    await venue.selectOption({ label: "Minibar" });
    await expect(
      page.getByText(/Separately charged purchases default to/),
    ).toBeVisible();
    await expect(useSuggestion("$0.00")).toHaveCount(0);
    await venue.selectOption({ label: bar.name });
    await expect(coverage).toHaveValue("0.00");
    await expect(price).toHaveValue("4.50");
    const suggestion = useSuggestion("$4.50");
    if (menuPrice !== null) {
      await suggestion.scrollIntoViewIfNeeded();
      await page.getByRole("dialog", { name: "Edit drink log" }).screenshot({
        path: testInfo.outputPath(
          "powerade-recover-historic-coverage-mobile.png",
        ),
      });
    }
    await suggestion.click();
    await expect(coverage).toHaveValue("4.50");
    await page
      .getByRole("button", { name: "Save changes", exact: true })
      .click();
    await expect(page.getByRole("dialog")).toHaveCount(0);

    await page.reload();
    await navigate(page, "Drink log");
    await row.click();
    await expect(price).toHaveValue("4.50");
    await expect(coverage).toHaveValue("4.50");
    await expect(useSuggestion("$4.50")).toHaveCount(0);
    await close.click();

    await openLog(page);
    await page
      .getByRole("searchbox", { name: "Search drinks" })
      .fill("Bottled Powerade");
    await page
      .getByRole("button", { name: "Select Powerade", exact: true })
      .click();
    await expect(price).toHaveValue("4.50");
    await expect(coverage).toHaveValue("4.50");
  });
}
