import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page
    .getByRole("button", { name: "Take a look with sample data" })
    .click();
});

test("drink choices wrap and only the fields scroll, including during search", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("button", { name: "Log a drink" }).click();
  const dialog = page.getByRole("dialog", { name: "Log a drink" });
  const fields = dialog.locator(".log-fields");
  const save = dialog.getByRole("button", { name: "Save drink" });
  const header = dialog.getByRole("heading");
  await expect(fields).toHaveCSS("overscroll-behavior-y", "none");
  await expect(dialog.locator(".recent-chips button")).toHaveCount(6);
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [667, 375],
    [1280, 800],
  ]) {
    await page.setViewportSize({ width, height });
    const top = (await header.boundingBox())!.y;
    const bottom = (await save.boundingBox())!.y;
    expect(
      await dialog
        .locator(".recent-chips")
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);
    const fieldScroll = await fields.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
      return { top: el.scrollTop, available: el.scrollHeight - el.clientHeight };
    });
    expect(fieldScroll.top).toBeCloseTo(fieldScroll.available, 0);
    expect((await header.boundingBox())!.y).toBe(top);
    expect((await save.boundingBox())!.y).toBe(bottom);
    await expect(save).toBeInViewport();
    await dialog.getByRole("button", { name: "Browse" }).click();
    const search = dialog.getByRole("searchbox");
    const searchTop = (await search.boundingBox())!.y;
    await expect(search).toBeInViewport({ ratio: 1 });
    await expect(save).toBeHidden();
    const browser = dialog.locator(".drink-browser");
    expect(
      await browser.evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);
    await browser.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    expect(await browser.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    expect((await header.boundingBox())!.y).toBe(top);
    expect((await search.boundingBox())!.y).toBe(searchTop);
    await dialog.getByRole("button", { name: "Close", exact: true }).click();
  }
  await dialog.getByRole("button", { name: "Browse" }).click();
  await dialog.locator(".picker-results button").last().click();
  await expect(dialog.locator(".selected-drink")).toBeInViewport();
});

test("the native date field has a full row on phones and fits beside price on desktop", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("button", { name: "Log a drink" }).click();
  const dialog = page.getByRole("dialog", { name: "Log a drink" });
  const date = dialog.getByLabel("Date", { exact: true });
  const price = dialog.getByLabel("Menu price · USD", { exact: true });
  const save = dialog.getByRole("button", { name: "Save drink" });
  for (const width of [320, 375, 390, 393, 430, 1280]) {
    await page.setViewportSize({ width, height: 700 });
    await date.scrollIntoViewIfNeeded();
    const d = (await date.boundingBox())!;
    const p = (await price.boundingBox())!;
    const s = (await save.boundingBox())!;
    expect(d.x + d.width).toBeCloseTo(s.x + s.width, 0);
    expect(d.y + d.height).toBeLessThanOrEqual(s.y);
    if (width <= 430) {
      expect(d.x).toBeCloseTo(s.x, 0);
      expect(d.y).toBeGreaterThan(p.y + p.height);
    } else {
      expect(d.y).toBe(p.y);
      expect(d.x).toBeGreaterThan(p.x + p.width);
    }
  }
});

test("a waiting service worker respects an open draft and can be deferred and applied", async ({
  page,
}) => {
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page.reload();
  await page.getByRole("button", { name: "Log a drink" }).click();
  const price = page.getByLabel("Menu price · USD", { exact: true });
  await price.fill("7.50");
  // Changing the script URL installs the same build as a waiting update.
  await page.evaluate(async () => {
    await navigator.serviceWorker.register("/sw.js?update-test");
  });
  const reopen = page.getByRole("button", {
    name: "Update",
    exact: true,
    includeHidden: true,
  });
  await expect(reopen).toBeAttached();
  const prompt = page.getByRole("dialog", { name: "Update ready!" });
  await expect(prompt).toHaveCount(0);
  await expect(price).toHaveValue("7.50");
  await page.keyboard.press("Escape");
  await expect(prompt).toBeVisible();
  await expect(prompt.locator(".update-buoy")).toHaveCSS(
    "animation-name",
    "buoy-bob",
  );
  await prompt.getByRole("button", { name: "Later" }).click();
  await expect(prompt).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await reopen.click();
  await expect(prompt.locator(".update-buoy")).toHaveCSS(
    "animation-name",
    "none",
  );
  const reload = page.waitForEvent(
    "framenavigated",
    (frame) => frame === page.mainFrame(),
  );
  await prompt.getByRole("button", { name: "Update app" }).click();
  await reload;
  await expect(page.locator(".stat").first().locator("strong")).toHaveText(
    "18",
  );
});
