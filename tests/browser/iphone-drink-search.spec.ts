import { devices, expect, test, type Page } from "@playwright/test";
import { navigate, openLog } from "./navigation";

const { defaultBrowserType: _, ...iphone } = devices["iPhone 8"];
test.use({ ...iphone, reducedMotion: "reduce" });

/** Resize and pan only the visual viewport, leaving the layout viewport full-height. */
async function setKeyboardViewport(
  page: Page,
  {
    height,
    top = 0,
    event = "resize",
  }: { height?: number; top?: number; event?: "resize" | "scroll" } = {},
) {
  await page.evaluate(
    ({ height, top, event }) => {
      const viewport = window.visualViewport!;
      if (height === undefined) {
        Reflect.deleteProperty(viewport, "height");
        Reflect.deleteProperty(viewport, "offsetTop");
      } else {
        Object.defineProperties(viewport, {
          height: { configurable: true, value: height },
          offsetTop: { configurable: true, value: top },
        });
      }
      viewport.dispatchEvent(new Event(event));
    },
    { height, top, event },
  );
}

async function showKeyboardIllustration(page: Page, bottom: number) {
  await page.evaluate((top) => {
    // The visible keyboard in the capture is a test-only illustration.
    const keyboard = document.createElement("div");
    keyboard.id = "simulated-keyboard";
    keyboard.popover = "manual";
    keyboard.setAttribute("aria-hidden", "true");
    keyboard.style.cssText = `
      position: fixed; inset: ${top}px 0 0; width: auto; height: auto;
      max-width: none; max-height: none; margin: 0; border: 0;
      padding: 8px 4px 18px; background: #d2d5dd; color: #15161a;
      display: flex; flex-direction: column; gap: 7px;
      font: 16px system-ui; pointer-events: none;
    `;
    const caption = document.createElement("div");
    caption.textContent = "Simulated iPhone keyboard";
    caption.style.cssText =
      "text-align: center; font-size: 12px; padding: 4px;";
    keyboard.append(caption);
    for (const keys of [
      [..."qwertyuiop"],
      [..."asdfghjkl"],
      ["⇧", ..."zxcvbnm", "⌫"],
      ["123", "space", "Search"],
    ]) {
      const row = document.createElement("div");
      row.style.cssText =
        "display:flex; gap:4px; justify-content:center; flex:1;";
      for (const key of keys) {
        const tile = document.createElement("span");
        tile.textContent = key;
        tile.style.cssText = `
          display:grid; place-items:center; border-radius:5px; background:#fff;
          box-shadow:0 1px #979ca9; width:calc((100% - 36px) / 10);
        `;
        if (key === "space") tile.style.width = "55%";
        if (key === "Search") {
          tile.style.cssText += "width:20%; background:#2563eb; color:#fff;";
        }
        row.append(tile);
      }
      keyboard.append(row);
    }
    document.body.append(keyboard);
    keyboard.showPopover();
  }, bottom);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "standalone", { value: true });
  });
  await page.clock.setFixedTime(new Date("2026-11-14T15:00:00.000Z"));
  await page.goto("/");
  await page
    .getByRole("button", { name: "Take a look with sample data" })
    .tap();
});

for (const screen of [
  { width: 320, height: 568, keyboard: 270 },
  { width: 375, height: 667, keyboard: 285 },
]) {
  test(`iPhone ${screen.width}px keeps search results tappable and restores the log form`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: screen.width, height: screen.height });
    if (screen.width === 320) {
      await openLog(page);
    } else {
      await page
        .getByRole("button", { name: "Log a drink", exact: true })
        .tap();
    }
    const dialog = page.getByRole("dialog", { name: "Log a drink" });
    const search = dialog.getByRole("searchbox", { name: "Search drinks" });
    const sailor = dialog.getByLabel("For whom?");
    const venue = dialog.getByLabel("Where?");
    const price = dialog.getByLabel("Menu price · USD");
    const initialHeight = (await dialog.boundingBox())!.height;

    await expect(dialog.getByRole("heading")).toBeFocused();
    await expect(search).toBeInViewport({ ratio: 1 });
    await expect(
      dialog.getByRole("button", { name: /^Recent / }).first(),
    ).toBeInViewport();
    await sailor.selectOption({ label: "Alex" });
    await venue.selectOption({ label: "Schooner Bar" });

    await search.tap();
    const height = screen.height - screen.keyboard - 24;
    await setKeyboardViewport(page, { height });
    await expect(dialog).toHaveAttribute("data-keyboard", "");
    await search.pressSequentially("old fashioned");

    const top = 24;
    const bottom = top + height;
    // iOS can pan after the keyboard's resize event, without resizing again.
    await setKeyboardViewport(page, { height, top, event: "scroll" });
    await expect.poll(async () => (await dialog.boundingBox())!.y).toBe(top);
    expect((await dialog.boundingBox())!.height).toBeLessThanOrEqual(height);
    await expect(search).toBeFocused();
    expect(
      parseFloat(await search.evaluate((el) => getComputedStyle(el).fontSize)),
    ).toBeGreaterThanOrEqual(16);

    const first = dialog.locator(".picker-results button").first();
    const second = dialog.locator(".picker-results button").nth(1);
    await expect(first).toBeInViewport({ ratio: 1 });
    await expect(second).toBeInViewport({ ratio: 1 });
    const firstBox = (await first.boundingBox())!;
    const secondBox = (await second.boundingBox())!;
    expect(firstBox.height).toBeGreaterThanOrEqual(44);
    expect(secondBox.y + secondBox.height).toBeLessThanOrEqual(bottom);

    if (screen.width === 375) {
      await page.setViewportSize({ width: 667, height: 375 });
      await setKeyboardViewport(page, { height: 170 });
      await expect
        .poll(async () => (await dialog.boundingBox())!.height)
        .toBe(170);
      await expect(search).toBeInViewport({ ratio: 1 });
      await expect(first).toBeInViewport({ ratio: 1 });
      await page.setViewportSize({
        width: screen.width,
        height: screen.height,
      });
      await setKeyboardViewport(page, { height, top });
      await expect.poll(async () => (await dialog.boundingBox())!.y).toBe(top);
      await showKeyboardIllustration(page, bottom);
      await page.screenshot({
        path: testInfo.outputPath("iphone-search-keyboard.png"),
        scale: "css",
      });
    }

    const results = dialog.locator(".drink-browser");
    const searchTop = (await search.boundingBox())!.y;
    const last = dialog.locator(".picker-results button").last();
    await results.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    await last.scrollIntoViewIfNeeded();
    expect(await results.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    expect((await search.boundingBox())!.y).toBe(searchTop);
    await expect(search).toBeFocused();
    await expect(last).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => window.scrollY)).toBe(0);

    // Select by touch while the simulated keyboard still occupies space.
    const selectedName = (await last.getAttribute("aria-label"))!.replace(
      /^Select /,
      "",
    );
    await last.tap();
    const selected = dialog.locator(".selected-drink");
    await expect(search).not.toBeFocused();
    await expect(selected).toBeFocused();
    await expect(selected).toContainText(selectedName);

    await setKeyboardViewport(page);
    await page
      .locator("#simulated-keyboard")
      .evaluateAll((elements) =>
        elements.forEach((element) => element.remove()),
      );
    await expect(dialog).not.toHaveAttribute("data-keyboard", "");
    await expect
      .poll(async () => (await dialog.boundingBox())!.height)
      .toBeCloseTo(initialHeight, 0);
    await expect(sailor.locator("option:checked")).toHaveText("Alex");
    await expect(venue.locator("option:checked")).toHaveText("Schooner Bar");
    await expect(price).toHaveValue(/^\d+\.\d{2}$/);

    if (screen.width === 375) {
      await page.screenshot({
        path: testInfo.outputPath("iphone-log-details.png"),
        scale: "css",
      });
    }

    // Dismiss the keyboard independently, then return to the selected draft.
    await search.tap();
    await setKeyboardViewport(page, { height, top });
    await search.fill("colada");
    await expect(dialog).toHaveAttribute("data-keyboard", "");
    await setKeyboardViewport(page);
    await expect(dialog).not.toHaveAttribute("data-keyboard", "");
    await expect(
      dialog.getByRole("button", { name: "Select Piña Colada", exact: true }),
    ).toBeInViewport();
    await search.press("Enter");
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Close", exact: true }).tap();
    await expect(selected).toContainText(selectedName);
    await expect(search).not.toBeFocused();

    await dialog.getByRole("button", { name: "Save drink" }).tap();
    await expect(dialog).toHaveCount(0);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    const menu = page.getByRole("button", { name: "Open menu", exact: true });
    await expect(menu).toBeInViewport({ ratio: 1 });
    await menu.tap();
    const sheet = page.getByRole("dialog", { name: "All aboard" });
    const sheetBox = (await sheet.boundingBox())!;
    expect(sheetBox.y + sheetBox.height).toBeCloseTo(screen.height, 0);
    await sheet.getByRole("button", { name: "Close dialog" }).tap();

    await navigate(page, "Drink log");
    await expect(page.locator(".log-row")).toHaveCount(19);
    await expect(
      page
        .locator(".log-row")
        .filter({ hasText: selectedName })
        .filter({ hasText: "Alex · Schooner Bar" }),
    ).toHaveCount(1);
  });
}
