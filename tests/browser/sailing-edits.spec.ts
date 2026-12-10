import { expect, test, type Page } from "@playwright/test";
import { backup, demoData } from "../../src/model";
import { navigate, openBackups, openLog } from "./navigation";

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
  const confirmation = page.getByRole("dialog", { name: "Are you sure?" });
  const beforeDeparture = page.getByRole("dialog", { name: "Edit drink log" });
  const notes = beforeDeparture.getByLabel("Notes (optional)");
  const saveBeforeDeparture = beforeDeparture.getByRole("button", {
    name: "Save changes",
  });
  await notes.fill("Saved before departure");
  await expect(confirmation).toHaveCount(0);
  await saveBeforeDeparture.click();
  await expect(
    confirmation.getByRole("heading", {
      name: "This sailing hasn’t started yet.",
    }),
  ).toBeVisible();
  await confirmation.getByRole("button", { name: "Cancel" }).click();
  await expect(notes).toHaveValue("Saved before departure");
  await saveBeforeDeparture.click();
  await confirmation.getByRole("button", { name: "Yes" }).click();
  await expect(confirmation).toHaveCount(0);
  await navigate(page, "Drink log");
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
  await expect(
    confirmation.getByRole("heading", { name: "This sailing has ended." }),
  ).toBeVisible();
  await confirmation.getByRole("button", { name: "Cancel" }).click();
  await expect(editor.getByLabel("Notes (optional)")).toHaveValue(
    "Attempted after midnight",
  );
  await page.reload();
  await navigate(page, "Drink log");
  await firstDrink.click();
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
  await confirmation.getByRole("button", { name: "Yes" }).click();
  await expect(confirmation).toHaveCount(0);
  await page.reload();
  await navigate(page, "Drink log");
  await expect(olderDrink).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Delete Older drink" }),
  ).toBeEnabled();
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
    await expect(
      page.getByRole("button", { name: "Log a drink" }),
    ).toBeEnabled();
    await page.getByRole("button", { name: "Open menu" }).click();
    await expect(
      page.getByRole("navigation").getByRole("button", { name: "Log a drink" }),
    ).toBeEnabled();
    await page.keyboard.press("Escape");

    await navigate(page, "Drink log");
    await expect(page.getByText("Older drink", { exact: true })).toBeVisible();
    await expect(page.locator("button.log-row")).toHaveCount(2);
    await expect(page.getByRole("button", { name: /^Delete / })).toHaveCount(2);

    await navigate(page, "Sailing & crew");
    await expect(page.getByRole("heading", { name: "Alex" })).toBeVisible();
    await expect(page.locator("button.crew-card")).toHaveCount(
      completed ? 0 : 2,
    );
    await expect(
      page.getByRole("button", { name: "Add sailor", exact: true }),
    ).toHaveCount(completed ? 0 : 1);
    await expect(
      page.getByRole("button", { name: "Edit sailing", exact: true }),
    ).toHaveCount(0);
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

test("confirm adding and removing a drink before and after a sailing", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-11-13T20:00:00Z"));
  const { sailing } = await restoreSailing(page);
  const confirmation = page.getByRole("dialog", { name: "Are you sure?" });
  const count = page.locator(".stat").first().locator("strong");
  const editor = page.getByRole("dialog", { name: "Log a drink" });
  const save = editor.getByRole("button", { name: "Save drink", exact: true });
  const yes = confirmation.getByRole("button", { name: "Yes", exact: true });
  const cancel = confirmation.getByRole("button", {
    name: "Cancel",
    exact: true,
  });

  await page.getByRole("button", { name: "Log a drink", exact: true }).click();
  await expect(editor.getByLabel("Date", { exact: true })).toHaveValue(
    sailing.start,
  );
  await expect(confirmation).toHaveCount(0);
  await editor
    .getByRole("searchbox", { name: "Search drinks" })
    .fill("Piña Colada");
  await editor
    .getByRole("button", { name: "Select Piña Colada", exact: true })
    .click();
  await save.click();
  await expect(
    confirmation.getByRole("heading", {
      name: "This sailing hasn’t started yet.",
    }),
  ).toBeVisible();
  await cancel.click();
  await expect(save).toBeEnabled();
  await expect(editor.getByLabel("Date", { exact: true })).toHaveValue(
    sailing.start,
  );
  await save.click();
  await yes.click();
  await expect(confirmation).toHaveCount(0);
  await page.reload();
  await expect(count).toHaveText("3");

  await navigate(page, "Drink log");
  const newDrink = page.getByRole("button", {
    name: "Delete Piña Colada",
    exact: true,
  });
  await newDrink.click();
  await expect(confirmation).toContainText("Piña Colada");
  await cancel.click();
  await expect(newDrink).toBeVisible();

  await page.clock.setFixedTime(new Date("2026-11-21T20:00:00Z"));
  await page.reload();
  await navigate(page, "Drink log");
  await newDrink.click();
  await expect(confirmation).toContainText("Piña Colada");
  await yes.click();
  await expect(confirmation).toHaveCount(0);
  await expect(newDrink).toHaveCount(0);

  await openLog(page);
  await expect(editor.getByLabel("Date", { exact: true })).toHaveValue(
    sailing.end,
  );
  await editor
    .getByRole("searchbox", { name: "Search drinks" })
    .fill("Piña Colada");
  await editor
    .getByRole("button", { name: "Select Piña Colada", exact: true })
    .click();
  await save.click();
  await expect(
    confirmation.getByRole("heading", { name: "This sailing has ended." }),
  ).toBeVisible();
  await yes.click();
  await expect(confirmation).toHaveCount(0);
  await page.reload();
  await expect(count).toHaveText("3");
  await navigate(page, "Drink log");
  await expect(
    page.locator(".log-row").filter({ hasText: "Piña Colada" }),
  ).toContainText("Nov 20");
});

test("on both boundary days, adding opens directly and deletion still requires confirmation", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-11-14T20:00:00Z"));
  await restoreSailing(page);
  for (const [date, drink] of [
    ["2026-11-14", "First day drink"],
    ["2026-11-20", "Older drink"],
  ]) {
    await page.clock.setFixedTime(new Date(`${date}T20:00:00Z`));
    await page.reload();
    await openLog(page);
    await expect(
      page.getByRole("dialog", { name: "Log a drink" }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await navigate(page, "Drink log");
    const button = page.getByRole("button", {
      name: `Delete ${drink}`,
      exact: true,
    });
    const confirmation = page.getByRole("dialog", { name: "Are you sure?" });
    await button.click();
    await expect(confirmation).toContainText(drink);
    await confirmation.getByRole("button", { name: "Cancel" }).click();
    await expect(button).toBeVisible();
    await button.click();
    await confirmation.getByRole("button", { name: "Yes" }).click();
    await expect(button).toHaveCount(0);
  }
});
