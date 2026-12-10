import { test, expect, type Locator, type CDPSession } from "@playwright/test";
import { navigate } from "./navigation";

test.use({
  isMobile: true,
  hasTouch: true,
  viewport: { width: 390, height: 844 },
});

async function swipe(
  touch: CDPSession,
  target: Locator,
  distance: number,
  cancel = false,
  inspect?: () => Promise<void>,
) {
  const box = (await target.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const point = (top: number) => [
    { x, y: top, radiusX: 4, radiusY: 4, force: 1 },
  ];
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: point(y),
  });
  for (let step = 1; step <= 6; step++) {
    await touch.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: point(y + (distance * step) / 6),
    });
  }
  if (inspect) await inspect();
  await touch.send("Input.dispatchTouchEvent", {
    type: cancel ? "touchCancel" : "touchEnd",
    touchPoints: [],
  });
}

test("menu ignores surrounding taps and requires a one-third drag to slide closed", async ({
  page,
}) => {
  const touch = await page.context().newCDPSession(page);
  await page.goto("/");
  await page
    .getByRole("button", { name: "Take a look with sample data" })
    .click();
  await navigate(page, "Menus & prices");
  await page.evaluate(() => window.scrollTo(0, 500));
  const scrollBefore = await page.evaluate(() => window.scrollY);
  await page.getByRole("button", { name: "Open menu" }).click();
  const menu = page.getByRole("dialog", { name: "All aboard" });
  const handle = menu.locator(".sheet-handle");
  await expect(menu).toHaveCSS("opacity", "1");
  const compact = (await menu.boundingBox())!;
  const expandedHeight = await menu.evaluate((dialog) =>
    parseFloat(getComputedStyle(dialog).maxHeight),
  );
  expect(expandedHeight).toBeGreaterThan(compact.height);
  await page.touchscreen.tap(12, compact.y - 12);
  await expect(menu).toBeVisible();
  // The sheet's own padding above/beside the grip is not a dismiss target either.
  await page.touchscreen.tap(8, compact.y + 8);
  await expect(menu).toBeVisible();
  await swipe(touch, handle, -140, false, async () => {
    await expect
      .poll(async () => (await menu.boundingBox())!.height)
      .toBeCloseTo(Math.min(compact.height + 140, expandedHeight), 0);
    await expect(menu).toHaveAttribute("data-dragging", "true");
  });
  await expect(menu).toHaveAttribute("data-sheet", "expanded");
  await expect
    .poll(async () => (await menu.boundingBox())!.height)
    .toBeCloseTo(expandedHeight, 0);
  await page.screenshot({
    path: "test-results/menu-sheet-expanded.png",
    animations: "disabled",
  });
  const expanded = (await menu.boundingBox())!;
  await swipe(touch, handle, 100);
  await expect(menu).toHaveAttribute("data-sheet", "expanded");
  await expect
    .poll(async () => Math.abs((await menu.boundingBox())!.y - expanded.y))
    .toBeLessThan(1);
  await handle.tap();
  await expect(menu).toHaveAttribute("data-sheet", "compact");
  await expect
    .poll(async () =>
      Math.abs((await menu.boundingBox())!.height - compact.height),
    )
    .toBeLessThan(1);
  await swipe(touch, handle, compact.height * 0.32);
  await expect(menu).toBeVisible();
  await expect
    .poll(async () => Math.abs((await menu.boundingBox())!.y - compact.y))
    .toBeLessThan(1);
  await swipe(touch, handle, compact.height * 0.4, true);
  await expect(menu).toBeVisible();
  await expect
    .poll(async () => Math.abs((await menu.boundingBox())!.y - compact.y))
    .toBeLessThan(1);
  await page.screenshot({
    path: "test-results/menu-snap-back.png",
    animations: "disabled",
  });
  await swipe(touch, handle, compact.height * 0.35, false, async () => {
    await expect
      .poll(async () => (await menu.boundingBox())!.y)
      .toBeGreaterThan(compact.y + compact.height / 3);
  });
  await expect(menu).toHaveAttribute("data-closing", "true");
  await expect(menu).toHaveCount(0);
  expect(await page.evaluate(() => window.scrollY)).toBe(scrollBefore);
  await expect(page.getByRole("button", { name: "Open menu" })).toBeFocused();
  // An expanded sheet uses the same one-third rule, without an intermediate collapse.
  await page.getByRole("button", { name: "Open menu" }).click();
  await handle.tap();
  await expect
    .poll(async () => (await menu.boundingBox())!.height)
    .toBeCloseTo(expandedHeight, 0);
  await swipe(touch, handle, (await menu.boundingBox())!.height / 3 + 15);
  await expect(menu).toHaveCount(0);
  await touch.detach();
});

test("handle supports taps and keyboard, reflows on rotation, and respects reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page
    .getByRole("button", { name: "Take a look with sample data" })
    .click();
  await page.getByRole("button", { name: "Open menu" }).click();
  const menu = page.getByRole("dialog", { name: "All aboard" });
  const handle = page.locator(".sheet-handle");
  // A captured touch can finish without Chrome synthesizing a click.
  await handle.evaluate((button) =>
    button.addEventListener("touchend", (event) => event.preventDefault(), {
      once: true,
      passive: false,
    }),
  );
  await handle.tap();
  await expect(handle).toHaveAccessibleName("Collapse navigation menu");
  await expect(menu).toHaveAttribute("data-sheet", "expanded");
  await handle.press("Enter");
  await expect(menu).toHaveAttribute("data-sheet", "compact");
  await handle.press("Space");
  await expect(menu).toHaveAttribute("data-sheet", "expanded");
  await expect(menu).toHaveCSS("transition-duration", "0s");
  await handle.press("ArrowDown");
  await expect(handle).toHaveCSS("outline-style", "none");
  await expect(handle.locator("span")).toHaveCSS(
    "background-color",
    "rgb(53, 79, 255)",
  );
  await expect(menu).toHaveAttribute("data-sheet", "compact");
  await handle.press("ArrowUp");
  await expect(menu).toHaveAttribute("data-sheet", "expanded");
  await page.setViewportSize({ width: 667, height: 375 });
  await expect(menu).toHaveAttribute("data-sheet", "compact");
  expect((await menu.boundingBox())!.height).toBeLessThanOrEqual(359);
  const touch = await page.context().newCDPSession(page);
  await page.screenshot({
    path: "test-results/menu-sheet-landscape.png",
    animations: "disabled",
  });
  // Content scrolling remains separate from the sheet handle, including in landscape.
  const content = menu.locator(".sheet-content");
  await swipe(touch, content, -90);
  await expect(menu).toBeVisible();
  await expect
    .poll(() => content.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(20);
  await swipe(touch, handle, (await menu.boundingBox())!.height / 3 + 10);
  await expect(menu).toHaveCount(0);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(handle).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await touch.detach();
});

test("installation guide has a real draggable handle with scrolling and dismissal", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Open menu" }).click();
  await page
    .getByRole("button", { name: "Install SipAhoy", exact: true })
    .click();
  const guide = page.getByRole("dialog", { name: "Install SipAhoy" });
  const handle = guide.locator(".sheet-handle");
  await expect(handle).toBeVisible();
  await expect(handle).toHaveAccessibleName("Expand installation guide");
  await expect(guide).toHaveAttribute("data-sheet", "compact");
  await handle.tap();
  await expect(guide).toHaveAttribute("data-sheet", "expanded");
  await expect(handle).toHaveAccessibleName("Collapse installation guide");
  const touch = await page.context().newCDPSession(page);
  await swipe(touch, handle, 30);
  await expect(guide).toBeVisible();
  await expect(guide).not.toHaveAttribute("data-closing", "true");
  await page.setViewportSize({ width: 667, height: 375 });
  await expect(guide).toHaveAttribute("data-sheet", "compact");
  const content = guide.locator(".sheet-content");
  await swipe(touch, content, -90);
  await expect
    .poll(() => content.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(20);
  await expect(handle).toBeInViewport();
  await page.screenshot({
    path: "test-results/install-sheet-landscape.png",
    animations: "disabled",
  });
  await swipe(touch, handle, (await guide.boundingBox())!.height / 3 + 10);
  await expect(guide).toHaveCount(0);
  await touch.detach();
});
