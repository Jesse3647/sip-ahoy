import { test, expect, devices, type Page } from "@playwright/test";

// These cover the page-owned handoff. Native installation and OS frames need hardware.
async function emulateInstalledMode(page: Page, os: "iPhone" | "Android") {
  await page.addInitScript((os) => {
    if (os === "iPhone") {
      Object.defineProperty(navigator, "standalone", { value: true });
    } else {
      const matchMedia = window.matchMedia.bind(window);
      window.matchMedia = (query) =>
        matchMedia(query === "(display-mode: standalone)" ? "all" : query);
    }
  }, os);
}

for (const [os, device] of [
  ["iPhone", devices["iPhone 13"]],
  ["Android", devices["Pixel 7"]],
] as const) {
  test.describe(os, () => {
    test.use({
      userAgent: device.userAgent,
      viewport: device.viewport,
      reducedMotion: "no-preference",
      isMobile: true,
      hasTouch: true,
    });

    test("shows the brand before the bundle and hands off while photos are pending", async ({
      page,
    }) => {
      await emulateInstalledMode(page, os);
      let release!: () => void;
      const bundle = new Promise<void>((resolve) => {
        release = resolve;
      });
      await page.route("**/assets/*.js", async (route) => {
        await bundle;
        await route.continue();
      });
      await page.route(/\.(jpg|webp)$/, () => {});
      await page.goto("/", { waitUntil: "commit" });
      const splash = page.locator("#launch");
      await expect(splash).toBeVisible();
      await expect(page.locator("#launch-mark")).toHaveText("sipahoy.");
      await expect(splash).toHaveCSS("background-color", "rgb(100, 55, 230)");
      await expect(page.locator("#root")).toBeEmpty();
      // Let the bounce finish to exercise the slow-start ripple deterministically.
      await page
        .locator("#launch-dot")
        .evaluate((dot) =>
          Promise.all(
            dot.getAnimations().map((animation) => animation.finished),
          ).then(() => {}),
        );
      await page.evaluate(() => {
        window.addEventListener(
          "sipahoy-ready",
          () => {
            const splash = document.getElementById("launch");
            document.body.dataset.handoffPointerEvents =
              (splash && getComputedStyle(splash).pointerEvents) || "";
          },
          { once: true },
        );
      });
      release();
      await expect(page.locator("body")).toHaveAttribute(
        "data-handoff-pointer-events",
        "none",
      );
      await page.getByRole("button", { name: "Open menu" }).click();
      await expect(
        page.getByRole("dialog", { name: "All aboard" }),
      ).toBeVisible();
      await page.evaluate(() => {
        document.dispatchEvent(new Event("visibilitychange"));
        window.dispatchEvent(
          new PageTransitionEvent("pageshow", { persisted: true }),
        );
      });
      await expect(splash).toHaveCount(0);
    });
  });
}

test.describe("mobile startup recovery", () => {
  test.use({
    userAgent: devices["iPhone 13"].userAgent,
    reducedMotion: "reduce",
  });

  test("hands off immediately to the journal recovery action on a read failure", async ({
    page,
  }) => {
    await emulateInstalledMode(page, "iPhone");
    await page.addInitScript(() => {
      indexedDB.open = () => {
        throw new Error("Storage unavailable");
      };
      window.addEventListener(
        "sipahoy-ready",
        () => {
          // The inline handoff listener runs in the same dispatch, before the next paint.
          queueMicrotask(() => {
            document.body.dataset.splashRemoved = String(
              !document.getElementById("launch"),
            );
          });
        },
        { once: true },
      );
    });
    await page.goto("/");
    await expect(page.getByRole("alert")).toContainText("Storage unavailable");
    await expect(page.getByRole("button", { name: "Reload" })).toBeEnabled();
    await expect(page.locator("body")).toHaveAttribute(
      "data-splash-removed",
      "true",
    );
  });

  test("retries a failed app download and reopens cached journal offline", async ({
    page,
    context,
  }) => {
    await emulateInstalledMode(page, "iPhone");
    await page.route("**/assets/*.js", (route) => route.abort());
    await page.goto("/");
    await expect(page.locator("#launch-dot")).toHaveCSS(
      "animation-name",
      "none",
    );
    await page.unroute("**/assets/*.js");
    await page.getByRole("button", { name: "Try again" }).click();
    await page
      .getByRole("button", { name: "Take a look with sample data" })
      .click();
    await expect(
      page.getByRole("heading", { name: "A little Caribbean escape" }),
    ).toBeVisible();
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await context.setOffline(true);
    await page.close();
    const reopened = await context.newPage();
    await emulateInstalledMode(reopened, "iPhone");
    await reopened.goto("/");
    await expect(
      reopened.getByRole("heading", { name: "A little Caribbean escape" }),
    ).toBeVisible();
    await expect(reopened.locator("#launch")).toHaveCount(0);
  });
});

for (const mode of ["mobile tab", "desktop standalone"]) {
  test.describe(mode, () => {
    if (mode === "mobile tab")
      test.use({ userAgent: devices["iPhone 13"].userAgent });
    test("keeps the ordinary loading view", async ({ page }) => {
      if (mode === "desktop standalone")
        await emulateInstalledMode(page, "Android");
      await page.route("**/assets/*.js", () => {});
      await page.goto("/", { waitUntil: "commit" });
      await page.locator("#root").waitFor({ state: "attached" });
      await expect(page.locator("#launch")).toBeHidden();
      await expect(page.locator("html")).not.toHaveClass(/launching/);
    });
  });
}
