import { expect, test, type Page } from "@playwright/test";
import { backup, demoData } from "../../src/model";
import { navigate, openBackups } from "./navigation";

test.use({ timezoneId: "America/Los_Angeles" });

async function restoreSailing(page: Page) {
  await page.goto("/");
  const data = demoData();
  const [sailing] = data.sailings;
  sailing.start = "2026-11-14";
  sailing.end = "2026-11-20";
  data.sailings.push({
    ...sailing,
    id: "second-sailing",
    name: "Second sailing",
  });
  data.entries = [
    {
      ...data.entries.find(
        (entry) => entry.travelerId === data.travelers[0].id,
      )!,
      sailingDate: sailing.start,
      name: "First day drink",
      notes: "",
      priceCents: 1400,
      coveredCents: 1200,
    },
    {
      ...data.entries[1],
      sailingDate: "2026-11-13",
      name: "Older drink",
    },
  ];
  await openBackups(page);
  await page.getByLabel("Choose JSON backup").setInputFiles({
    name: "sailing.json",
    mimeType: "application/json",
    buffer: Buffer.from(backup(data)),
  });
  await page
    .getByRole("button", { name: "Replace journal with this backup" })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  return { sailing, data };
}

test("drink edits follow the inclusive local sailing dates, including at save", async ({
  page,
}) => {
  // November 14 UTC is still November 13 in the sailing's local calendar.
  await page.clock.setFixedTime(new Date("2026-11-14T07:59:00Z"));
  const { sailing, data } = await restoreSailing(page);
  const firstDrink = page
    .locator(".log-row")
    .filter({ hasText: "First day drink" });
  const olderDrink = page
    .locator(".log-row")
    .filter({ hasText: "Older drink" });
  const packageValues = await page
    .locator(".package-numbers")
    .allTextContents();
  await firstDrink.click();
  const upcoming = page.getByRole("dialog", {
    name: "This sailing hasn’t started yet.",
  });
  await upcoming.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await navigate(page, "Drink log");
  await firstDrink.click();
  await expect(upcoming).toBeVisible();
  await upcoming.getByRole("button", { name: "Continue editing" }).click();
  const beforeDeparture = page.getByRole("dialog", { name: "Edit drink log" });
  await beforeDeparture
    .getByLabel("Notes (optional)")
    .fill("Saved before departure");
  await beforeDeparture.getByRole("button", { name: "Save changes" }).click();
  await expect(beforeDeparture).toHaveCount(0);
  await expect(olderDrink).toBeVisible();

  await page.clock.setFixedTime(new Date("2026-11-14T08:00:00Z"));
  await page.reload();
  await firstDrink.click();
  let editor = page.getByRole("dialog", { name: "Edit drink log" });
  await expect(editor).toBeVisible();
  await expect(editor.getByLabel("Notes (optional)")).toHaveValue(
    "Saved before departure",
  );
  await editor.getByLabel("Notes (optional)").fill("Saved on the first day");
  await editor.getByRole("button", { name: "Save changes" }).click();
  await expect(editor).toHaveCount(0);
  await expect(page.locator(".package-numbers")).toHaveText(packageValues);

  // November 21 UTC is still the last sailing day in Los Angeles.
  await page.clock.setFixedTime(new Date("2026-11-21T07:59:00Z"));
  await page.reload();
  await navigate(page, "Drink log");
  await firstDrink.click();
  editor = page.getByRole("dialog", { name: "Edit drink log" });
  const date = editor.getByLabel("Date", { exact: true });
  const save = editor.getByRole("button", { name: "Save changes" });
  await expect(date).toHaveAttribute("min", sailing.start);
  await expect(date).toHaveAttribute("max", sailing.end);
  for (const outside of ["2026-11-13", "2026-11-21"]) {
    await date.fill(outside);
    // Exercise application validation even if native date validation is bypassed.
    await editor.locator("form").dispatchEvent("submit", { cancelable: true });
    await expect(editor.getByRole("alert")).toHaveText(
      "Choose a date within this sailing.",
    );
  }
  await date.fill(sailing.end);
  await save.click();
  await expect(editor).toHaveCount(0);
  await expect(firstDrink).toContainText("Nov 20");

  await firstDrink.click();
  await editor.getByLabel("Notes (optional)").fill("Attempted after midnight");
  await page.clock.setFixedTime(new Date("2026-11-21T08:00:00Z"));
  await save.click();
  await expect(editor.getByRole("alert")).toHaveText(
    "This action is unavailable outside the sailing’s scheduled dates.",
  );
  await page.reload();
  await navigate(page, "Drink log");
  await firstDrink.click();
  const completed = page.getByRole("dialog", {
    name: "This sailing has ended.",
  });
  await completed.getByRole("button", { name: "Continue editing" }).click();
  await expect(editor.getByLabel("Notes (optional)")).toHaveValue(
    "Saved on the first day",
  );
  await editor.getByLabel("Date", { exact: true }).fill("2026-11-21");
  await editor.locator("form").dispatchEvent("submit", { cancelable: true });
  await expect(editor.getByRole("alert")).toHaveText(
    "Choose a date within this sailing.",
  );
  await editor.getByLabel("Date", { exact: true }).fill(sailing.end);
  await editor.getByLabel("Notes (optional)").fill("Saved after returning");
  await editor.getByRole("button", { name: "Save changes" }).click();
  await expect(editor).toHaveCount(0);
  await page.reload();
  await navigate(page, "Drink log");
  await expect(olderDrink).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Delete Older drink" }),
  ).toHaveCount(0);
  await page.getByLabel("Search drink log").fill("Saved after returning");
  await expect(firstDrink).toBeVisible();
  await page.getByLabel("Search drink log").fill("Attempted after midnight");
  await expect(firstDrink).toHaveCount(0);
  await navigate(page, "Overview");
  await expect(page.locator(".package-numbers")).toHaveText(packageValues);
  await expect(page.locator(".stat").first()).toContainText(
    String(data.entries.length),
  );
});

test("sailing screens keep the main controls on desktop and mobile", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-11-16T18:00:00Z"));
  const { sailing } = await restoreSailing(page);
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await navigate(page, "Overview");
    await expect(
      page.getByRole("heading", { name: "Your sailors" }),
    ).toHaveCount(0);
    await expect(page.getByText(/comparison uses the full/i)).toHaveCount(0);
    await expect(page.getByText("Your sailing", { exact: true })).toHaveCount(
      0,
    );
    await expect(
      page
        .locator(".page-heading")
        .getByRole("button", { name: "Log a drink" }),
    ).toBeVisible();
    await navigate(page, "Drink log");
    await expect(page.getByText(/review, repeat, or edit/i)).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: /^(log a drink|repeat )/i }),
    ).toHaveCount(0);
    await navigate(page, "Sailing & crew");
    const picker = page.getByRole("button", {
      name: `Change sailing: ${sailing.name}`,
    });
    await expect(picker).toContainText(sailing.name);
    await expect(page.getByText(sailing.name, { exact: true })).toHaveCount(1);
    await expect(
      page.getByText(
        /current sailing|ready to sail|coverage is recorded per drink/i,
      ),
    ).toHaveCount(0);
    await page
      .getByRole("button", { name: "Edit sailing", exact: true })
      .click();
    await expect(
      page.getByRole("dialog", { name: "Edit sailing" }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await picker.click();
    const dialog = page.getByRole("dialog", { name: "Your sailings" });
    await expect(dialog.getByText(/current sailing/i)).toHaveCount(0);
    await expect(
      dialog.getByRole("button", { name: `Select ${sailing.name}` }),
    ).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("Escape");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
});

test("sailings are readable before departure and after the last day", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-11-13T20:00:00Z"));
  const { sailing } = await restoreSailing(page);
  for (const date of ["2026-11-13", "2026-11-21"]) {
    await page.clock.setFixedTime(new Date(`${date}T20:00:00Z`));
    await page.reload();
    await expect(
      page.getByRole("heading", { name: sailing.name }),
    ).toBeVisible();
    const completed = date === "2026-11-21";
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Log a drink" })).toHaveCount(
      0,
    );
    await page.getByRole("button", { name: "Open menu" }).click();
    await expect(
      page.getByRole("button", { name: "Log a drink" }),
    ).toBeDisabled();
    await page.keyboard.press("Escape");

    await navigate(page, "Drink log");
    await expect(page.getByText("Older drink", { exact: true })).toBeVisible();
    await expect(page.locator("button.log-row")).toHaveCount(2);
    await expect(page.getByRole("button", { name: /^Delete / })).toHaveCount(0);

    await navigate(page, "Sailing & crew");
    await expect(page.getByRole("heading", { name: "Alex" })).toBeVisible();
    await expect(page.locator("button.crew-card")).toHaveCount(2);
    await expect(
      page.getByRole("button", { name: "Add sailor", exact: true }),
    ).toHaveCount(completed ? 0 : 1);
    await expect(
      page.getByRole("button", { name: "Edit sailing", exact: true }),
    ).toBeEnabled();
    await page.getByRole("button", { name: /^Change sailing:/ }).click();
    await expect(
      page.getByRole("button", { name: `Select ${sailing.name}` }),
    ).toBeEnabled();
    await expect(
      page.getByRole("button", { name: `Delete ${sailing.name}` }),
    ).toBeEnabled();
    await expect(
      page.getByRole("button", { name: "Plan a new sailing" }),
    ).toBeEnabled();
    await page.keyboard.press("Escape");

    await navigate(page, "Menus & prices");
    const menuItem = page.locator(".menu-item").first();
    await expect(menuItem).toBeVisible();
    await menuItem.click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.locator("button.menu-item")).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: /^(Add a drink|Add venue)$/ }),
    ).toHaveCount(0);
  }
});

test("a crew editor opened on the last day cannot save after midnight", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-11-21T07:59:00Z"));
  await restoreSailing(page);
  await navigate(page, "Sailing & crew");
  await page
    .locator("button.crew-card")
    .filter({
      has: page.getByRole("heading", { name: "Alex", exact: true }),
    })
    .click();
  const editor = page.getByRole("dialog", { name: "Edit sailor" });
  await editor.getByLabel("Sailor name").fill("Attempted rename");
  await page.clock.setFixedTime(new Date("2026-11-21T08:00:00Z"));
  await editor.getByRole("button", { name: "Save sailor" }).click();
  await expect(editor.getByRole("alert")).toHaveText(
    "This action is unavailable outside the sailing’s scheduled dates.",
  );
  await page.reload();
  await navigate(page, "Sailing & crew");
  await expect(
    page.getByRole("heading", { name: "Alex", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Attempted rename" }),
  ).toHaveCount(0);
});

test("outside-date confirmations apply to one sailing and editor", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-11-13T20:00:00Z"));
  await restoreSailing(page);
  await navigate(page, "Sailing & crew");
  const editSailing = page.getByRole("button", {
    name: "Edit sailing",
    exact: true,
  });
  const sailor = page
    .locator("button.crew-card")
    .filter({ has: page.getByRole("heading", { name: "Alex", exact: true }) });
  const upcoming = page.getByRole("dialog", {
    name: "This sailing hasn’t started yet.",
  });
  await editSailing.click();
  await upcoming.getByRole("button", { name: "Continue editing" }).click();
  const sailingEditor = page.getByRole("dialog", { name: "Edit sailing" });
  await sailingEditor.getByLabel("Sailing name").fill("Renamed trip");
  await sailingEditor.getByRole("button", { name: "Save sailing" }).click();
  await expect(sailingEditor).toHaveCount(0);

  await sailor.click();
  await upcoming.getByRole("button", { name: "Continue editing" }).click();
  const crewEditor = page.getByRole("dialog", { name: "Edit sailor" });
  await crewEditor.getByLabel("Package cost per day").fill("77");
  await crewEditor.getByRole("button", { name: "Save sailor" }).click();
  await expect(crewEditor).toHaveCount(0);

  const picker = page.getByRole("button", { name: /^Change sailing:/ });
  await picker.click();
  await page.getByRole("button", { name: "Select Second sailing" }).click();
  await expect(picker).toContainText("Second sailing");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await editSailing.click();
  await upcoming.getByRole("button", { name: "Cancel" }).click();
  await expect(sailingEditor).toHaveCount(0);

  await picker.click();
  await page.getByRole("button", { name: "Select Renamed trip" }).click();
  await expect(picker).toContainText("Renamed trip");
  await page.clock.setFixedTime(new Date("2026-11-21T20:00:00Z"));
  await page.reload();
  await navigate(page, "Sailing & crew");
  const completed = page.getByRole("dialog", {
    name: "This sailing has ended.",
  });
  await expect(picker).toContainText("Renamed trip");
  await sailor.click();
  await completed.getByRole("button", { name: "Continue editing" }).click();
  await expect(crewEditor.getByLabel("Package cost per day")).toHaveValue(
    "77.00",
  );
  await crewEditor.getByLabel("Sailor name").fill("Alex Morgan");
  await crewEditor.getByRole("button", { name: "Save sailor" }).click();
  await expect(crewEditor).toHaveCount(0);
  await page.reload();
  await navigate(page, "Sailing & crew");
  await expect(
    page.getByRole("heading", { name: "Alex Morgan" }),
  ).toBeVisible();
});
