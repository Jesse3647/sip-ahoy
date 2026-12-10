import { test, expect, type Page } from "@playwright/test";
import { navigate } from "./navigation";
async function start(page: Page) {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Take a look with sample data" })
    .click();
  await navigate(page, "Sailing & crew");
}
async function edit(page: Page, name: string, beforeDeparture = false) {
  await page
    .locator(".crew-card")
    .filter({ has: page.getByRole("heading", { name, exact: true }) })
    .click();
  if (beforeDeparture) {
    await page
      .getByRole("dialog", { name: "This sailing hasn’t started yet." })
      .getByRole("button", { name: "Continue editing" })
      .click();
  }
  await expect(
    page.getByRole("dialog", { name: "Edit sailor", exact: true }),
  ).toBeVisible();
}
test("sailor wording, deletion cancellation, persistence, and replacing the final sailor", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await start(page);
  await expect(
    page.getByRole("heading", { name: "Sailors", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Live six-hour reactions, not an intoxication estimate.", {
      exact: true,
    }),
  ).toHaveCount(0);
  await expect(page.locator(".content")).not.toContainText(/\btravelers?\b/i);
  await edit(page, "Alex");
  page.once("dialog", (dialog) => dialog.dismiss());
  await page
    .getByRole("button", { name: "Delete sailor", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Edit sailor", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".crew-card")).toHaveCount(2);
  await page.screenshot({ path: "test-results/delete-sailor.png" });
  page.once("dialog", async (dialog) => {
    expect(dialog.message()).toContain("9 drink logs");
    await dialog.accept();
  });
  await page
    .getByRole("button", { name: "Delete sailor", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator(".crew-card")).toHaveCount(1);
  await navigate(page, "Overview");
  await expect(page.locator(".stat").first().locator("strong")).toHaveText("9");
  await expect(page.locator(".sailor-closeup")).toHaveAccessibleName(/Sam/);
  await page.reload();
  await navigate(page, "Sailing & crew");
  await expect(page.locator(".crew-card")).toHaveCount(1);
  await edit(page, "Sam");
  page.once("dialog", (dialog) => dialog.accept());
  await page
    .getByRole("button", { name: "Delete sailor", exact: true })
    .click();
  await expect(page.locator(".crew-card")).toHaveCount(0);
  await page.getByRole("button", { name: "Add sailor", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Delete sailor", exact: true }),
  ).toHaveCount(0);
  await page.getByLabel("Sailor name", { exact: true }).fill("Jesse");
  await page.getByRole("button", { name: "Save sailor", exact: true }).click();
  await expect(page.locator(".crew-card")).toHaveCount(1);
  await navigate(page, "Overview");
  await expect(page.locator(".stat").first().locator("strong")).toHaveText("0");
  await expect(page.locator(".sailor-closeup")).toHaveAccessibleName(/Jesse/);
});
test("a failed sailor deletion keeps the edit dialog, sailor and their logs", async ({
  page,
}) => {
  await start(page);
  await edit(page, "Alex");
  await page.evaluate(() => {
    const original = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (
      ...args: Parameters<IDBObjectStore["put"]>
    ) {
      if (this.name === "state")
        throw new DOMException("Full", "QuotaExceededError");
      return original.apply(this, args);
    };
  });
  page.once("dialog", (dialog) => dialog.accept());
  await page
    .getByRole("button", { name: "Delete sailor", exact: true })
    .click();
  await expect(
    page
      .getByRole("dialog", { name: "Edit sailor", exact: true })
      .getByRole("alert"),
  ).toContainText("could not be saved");
  await expect(page.getByLabel("Sailor name", { exact: true })).toHaveValue(
    "Alex",
  );
  await page.reload();
  await navigate(page, "Sailing & crew");
  await expect(page.locator(".crew-card")).toHaveCount(2);
  await navigate(page, "Overview");
  await expect(page.locator(".stat").first().locator("strong")).toHaveText(
    "18",
  );
});

test("set up a future sailing's crew and package at mobile width", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.setFixedTime(new Date("2027-02-01T18:00:00Z"));
  await start(page);

  const create = async (name: string) => {
    await page.getByRole("button", { name: /^Change sailing:/ }).click();
    await page.getByRole("button", { name: "Plan a new sailing" }).click();
    const dialog = page.getByRole("dialog", { name: "Create sailing" });
    await dialog.getByLabel("Sailing name").fill(name);
    await dialog
      .getByRole("combobox", { name: "Ship", exact: true })
      .selectOption("Wonder of the Seas");
    await dialog.getByLabel("First day").fill("2027-02-06");
    await dialog.getByLabel("Last day").fill("2027-02-12");
    await dialog.getByRole("button", { name: "Create sailing" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(
      page.getByRole("heading", { name, exact: true }),
    ).toBeVisible();
  };
  const select = async (name: string) => {
    await page.getByRole("button", { name: /^Change sailing:/ }).click();
    await page
      .getByRole("button", { name: `Select ${name}`, exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name, exact: true }),
    ).toBeVisible();
  };
  const prompt = page.getByRole("button", { name: "Add sailors", exact: true });
  const addSailor = page.getByRole("button", {
    name: "Add sailor",
    exact: true,
  });
  const saveSailor = page.getByRole("button", { name: "Save sailor" });
  const cost = page.getByLabel("Package cost for whole trip");
  const limit = page.getByLabel("Maximum covered per drink");

  await create("February cruise");
  await expect(prompt).toBeInViewport();
  await expect(page.getByText(/this sailing is read-only/i)).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Your sailors" })).toHaveCount(
    0,
  );
  await prompt.click();
  await expect(
    page.getByRole("button", { name: "Change sailing: February cruise" }),
  ).toBeVisible();
  await expect(addSailor).toBeInViewport();
  await addSailor.click();
  await page.getByLabel("Sailor name").fill("Taylor");
  await page.getByLabel("This sailor has a drink package").check();
  await page.getByLabel("Price entered as").selectOption("trip");
  await cost.fill("350");
  await page.getByLabel("Gratuities in this price?").selectOption("included");
  await limit.fill("14");
  await saveSailor.click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.reload();
  await expect(
    page.getByRole("heading", { name: "February cruise" }),
  ).toBeVisible();
  await expect(prompt).toHaveCount(0);
  await navigate(page, "Sailing & crew");
  await edit(page, "Taylor", true);
  await expect(cost).toHaveValue("350.00");
  await expect(limit).toHaveValue("14.00");
  await expect(page.getByRole("button", { name: "Delete sailor" })).toHaveCount(
    0,
  );
  await page.getByLabel("Sailor name").fill("Taylor Morgan");
  await cost.fill("375");
  await saveSailor.click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await create("Empty cruise");
  await expect(prompt).toBeVisible();
  await prompt.click();
  await expect(page.locator(".crew-card")).toHaveCount(0);
  await navigate(page, "Overview");
  await select("February cruise");
  await expect(prompt).toHaveCount(0);
  await page.reload();
  await navigate(page, "Sailing & crew");
  await edit(page, "Taylor Morgan", true);
  await expect(cost).toHaveValue("375.00");
  await expect(limit).toHaveValue("14.00");
  await page.keyboard.press("Escape");

  await page.clock.setFixedTime(new Date("2027-02-13T18:00:00Z"));
  await page.reload();
  await select("Empty cruise");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(prompt).toHaveCount(0);
  await navigate(page, "Sailing & crew");
  await expect(addSailor).toHaveCount(0);
});
