import { test, expect, devices, type Page } from "@playwright/test";

// These cover the page-owned handoff. Native installation and OS frames need hardware.
async function emulateInstalledMode(
  page: Page,
  signal: "navigator.standalone" | "display-mode",
) {
  await page.addInitScript((signal) => {
    if (signal === "navigator.standalone") {
      Object.defineProperty(navigator, "standalone", { value: true });
    } else {
      const matchMedia = window.matchMedia.bind(window);
      window.matchMedia = (query) =>
        matchMedia(query === "(display-mode: standalone)" ? "all" : query);
    }
  }, signal);
}

for (const [platform, device] of [
  ["iPhone", devices["iPhone 13"]],
  ["Android", devices["Pixel 7"]],
  ["Mac Safari", devices["Desktop Safari"]],
  [
    "Mac Chrome",
    {
      ...devices["Desktop Chrome"],
      userAgent: devices["Desktop Chrome"].userAgent.replace(
        "Windows NT 10.0; Win64; x64",
        "Macintosh; Intel Mac OS X 10_15_7",
      ),
    },
  ],
] as const) {
  test.describe(platform, () => {
    test.use({
      userAgent: device.userAgent,
      viewport: device.viewport,
      reducedMotion: "no-preference",
      isMobile: device.isMobile,
      hasTouch: device.hasTouch,
    });

    test("shows the brand before the bundle and hands off while photos are pending", async ({
      page,
    }) => {
      await emulateInstalledMode(
        page,
        platform === "iPhone" ? "navigator.standalone" : "display-mode",
      );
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
      const mark = page.locator("#launch-mark");
      await expect(mark).toHaveText("sipahoy.");
      const launchFont = await mark.evaluate(
        (el) => getComputedStyle(el).fontFamily,
      );
      await expect(mark).toHaveCSS("-webkit-text-stroke-width", "0px");
      await expect(mark).toHaveCSS("font-weight", "850");
      await expect(mark).toHaveCSS("color", "rgb(32, 39, 71)");
      await expect(mark.getByText("ahoy", { exact: true })).toHaveCSS(
        "color",
        "rgb(49, 86, 245)",
      );
      const launchDotColor = await mark
        .locator("#launch-dot")
        .evaluate((el) => getComputedStyle(el).color);
      await expect(splash).toHaveCSS("background-color", "rgb(241, 238, 255)");
      await expect(page.locator("#root")).toBeEmpty();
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
      const navMark = page
        .getByRole("button", { name: "SipAhoy home" })
        .locator(".wordmark");
      await expect(navMark).toHaveCSS("font-family", launchFont);
      expect(launchDotColor).toBe("rgb(247, 139, 55)");
      await expect(navMark.locator("i")).toHaveCSS("color", launchDotColor);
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

test.describe("cached iPhone cold launch", () => {
  test.use({
    userAgent: devices["iPhone 13"].userAgent,
    viewport: devices["iPhone 13"].viewport,
    isMobile: true,
    hasTouch: true,
    reducedMotion: "no-preference",
  });

  test("bounces, fills the screen with the wordmark dot color, then fades on a fast offline start", async ({
    page,
    context,
  }) => {
    await page.goto("/");
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await page.close();
    await context.setOffline(true);

    const launch = await context.newPage();
    await emulateInstalledMode(launch, "navigator.standalone");
    await launch.addInitScript(() => {
      // Exercise the former sub-100 ms shortcut independently of runner speed.
      performance.now = () => 0;
      window.addEventListener(
        "sipahoy-ready",
        () => {
          queueMicrotask(() => Reflect.deleteProperty(performance, "now"));
          function sampleFrame() {
            const splash = document.getElementById("launch");
            const dot = document.getElementById("launch-dot");
            if (!splash || !dot) return;
            const opacity = Number(getComputedStyle(splash).opacity);
            if (splash.classList.contains("animating")) {
              document.body.dataset.revealDuration =
                getComputedStyle(splash).animationDuration;
            }
            const transform = getComputedStyle(dot).transform;
            if (
              opacity > 0.9 &&
              new DOMMatrix(transform === "none" ? undefined : transform).m42 <
                -4
            ) {
              document.body.dataset.paintedBounce = "true";
            }
            const ball = getComputedStyle(splash, "::after");
            const clip = /^circle\(([\d.]+)px at ([\d.]+)px ([\d.]+)px\)$/.exec(
              ball.clipPath,
            );
            if (clip && ball.backgroundColor !== getComputedStyle(dot).color) {
              document.body.dataset.fillColorMismatch = "true";
            }
            if (clip) {
              const [, radius, x, y] = clip.map(Number);
              const { width, height } = splash.getBoundingClientRect();
              const cornerDistance = Math.hypot(
                Math.max(x, width - x),
                Math.max(y, height - y),
              );
              if (radius > 5 && radius < cornerDistance && opacity === 1) {
                document.body.dataset.growingBall = "true";
              }
              if (radius >= cornerDistance && opacity === 1) {
                document.body.dataset.fullScreenBall = "true";
              }
              if (
                opacity < 1 &&
                opacity > 0 &&
                radius >= cornerDistance &&
                document.body.dataset.fullScreenBall
              ) {
                document.body.dataset.fadingBall = "true";
              }
            }
            requestAnimationFrame(sampleFrame);
          }
          requestAnimationFrame(sampleFrame);
        },
        { once: true },
      );
    });
    await launch.goto("/");
    await expect(launch.locator("body")).toHaveAttribute(
      "data-painted-bounce",
      "true",
    );
    await expect(launch.locator("body")).toHaveAttribute(
      "data-growing-ball",
      "true",
    );
    await expect(launch.locator("body")).toHaveAttribute(
      "data-full-screen-ball",
      "true",
    );
    await expect(launch.locator("body")).toHaveAttribute(
      "data-fading-ball",
      "true",
    );
    await expect(launch.locator("body")).toHaveAttribute(
      "data-reveal-duration",
      "1.5s",
    );
    await expect(launch.locator("#launch")).toHaveCount(0);
    await expect(launch.locator("body")).not.toHaveAttribute(
      "data-fill-color-mismatch",
      "true",
    );
    await expect(
      launch.getByRole("button", { name: "Open menu" }),
    ).toBeEnabled();
  });
});

test.describe("mobile startup recovery", () => {
  test.use({
    userAgent: devices["iPhone 13"].userAgent,
    reducedMotion: "reduce",
  });

  test("hands off immediately to the journal recovery action on a read failure", async ({
    page,
  }) => {
    await emulateInstalledMode(page, "navigator.standalone");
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
    await emulateInstalledMode(page, "navigator.standalone");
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
    await emulateInstalledMode(reopened, "navigator.standalone");
    await reopened.goto("/");
    await expect(
      reopened.getByRole("heading", { name: "A little Caribbean escape" }),
    ).toBeVisible();
    await expect(reopened.locator("#launch")).toHaveCount(0);
  });
});

for (const [mode, device, installed] of [
  ["mobile tab", devices["iPhone 13"], false],
  ["Mac browser tab", devices["Desktop Safari"], false],
  ["Windows standalone", devices["Desktop Chrome"], true],
  ["iPadOS desktop user agent", devices["Desktop Safari"], true],
] as const) {
  test.describe(mode, () => {
    test.use({ userAgent: device.userAgent });
    test("keeps the ordinary loading view", async ({ page }) => {
      if (installed) await emulateInstalledMode(page, "display-mode");
      if (mode === "iPadOS desktop user agent") {
        await page.addInitScript(() =>
          Object.defineProperty(navigator, "maxTouchPoints", { value: 5 }),
        );
      }
      await page.route("**/assets/*.js", () => {});
      await page.goto("/", { waitUntil: "commit" });
      await page.locator("#root").waitFor({ state: "attached" });
      await expect(page.locator("#launch")).toBeHidden();
      await expect(page.locator("html")).not.toHaveClass(/launching/);
    });
  });
}

for (const { layout, landscape, statusBar } of [
  { layout: "portrait", landscape: false, statusBar: 0 },
  { layout: "landscape", landscape: true, statusBar: 0 },
  { layout: "portrait below the status bar", landscape: false, statusBar: 50 },
]) {
  test.describe(`matching iPhone artwork in ${layout}`, () => {
    const screen = landscape
      ? { width: 844, height: 390 }
      : { width: 390, height: 844 };
    test.use({
      userAgent: devices["iPhone 13"].userAgent,
      viewport: { width: screen.width, height: screen.height - statusBar },
      screen,
      deviceScaleFactor: 3,
      isMobile: true,
      hasTouch: true,
      reducedMotion: "no-preference",
    });

    test("starts from the native image and animates its dot in place", async ({
      page,
    }) => {
      await emulateInstalledMode(page, "navigator.standalone");
      if (landscape) {
        // iOS uses portrait device dimensions in the startup image media query.
        await page.addInitScript(() => {
          const match = window.matchMedia.bind(window);
          window.matchMedia = (query) =>
            match(
              query
                .replace("(device-width: 390px)", "(device-width: 844px)")
                .replace("(device-height: 844px)", "(device-height: 390px)"),
            );
        });
      }
      let release!: () => void;
      const bundle = new Promise<void>((resolve) => {
        release = resolve;
      });
      await page.route("**/assets/*.js", async (route) => {
        await bundle;
        await route.continue();
      });
      await page.goto("/", { waitUntil: "commit" });
      const splash = page.locator("#launch");
      const dot = page.locator("#launch-dot");
      await expect(splash).toHaveClass(/startup-art/);
      const imagePath = `/startup/lavender/${screen.width * 3}x${screen.height * 3}.png`;
      const firstFrame = await splash.screenshot();
      const diff = await page.evaluate(
        async ({ imagePath, screenshot, cropTop }) => {
          const pixelData = async (url: string, top = 0) => {
            const image = await createImageBitmap(
              await (await fetch(url)).blob(),
            );
            const canvas = new OffscreenCanvas(image.width, image.height);
            const context = canvas.getContext("2d")!;
            context.drawImage(image, 0, 0);
            return context.getImageData(0, top, image.width, image.height - top)
              .data;
          };
          const native = await pixelData(imagePath, cropTop);
          const web = await pixelData(`data:image/png;base64,${screenshot}`);
          if (native.length !== web.length) return -1;
          return native.reduce(
            (count, value, index) => count + Number(web[index] !== value),
            0,
          );
        },
        {
          imagePath,
          screenshot: firstFrame.toString("base64"),
          cropTop: statusBar * 3,
        },
      );
      expect(diff).toBe(0);

      const before = (await dot.boundingBox())!;
      await splash.evaluate((el) => {
        const period = el.querySelector("#launch-dot")!;
        const observer = new MutationObserver(() => {
          if (!el.classList.contains("animating")) return;
          observer.disconnect();
          const bounce = period.getAnimations()[0];
          bounce.pause();
          bounce.currentTime = 202.5;
          document.body.dataset.bouncedDotY = String(
            period.getBoundingClientRect().y,
          );
        });
        observer.observe(el, { attributes: true, attributeFilter: ["class"] });
      });
      release();
      await expect(splash).toHaveClass(/animating/);
      const origin = await splash.evaluate((el) =>
        el.style.getPropertyValue("--ball-origin").split(" ").map(parseFloat),
      );
      expect(origin[0]).toBeCloseTo(before.x + before.width / 2);
      expect(origin[1]).toBeCloseTo(before.y + before.height / 2);
      const bouncedY = await page
        .locator("body")
        .getAttribute("data-bounced-dot-y");
      expect(bouncedY).not.toBeNull();
      expect(Number(bouncedY)).toBeLessThan(before.y - 10);
      await expect(splash).toHaveCount(0);
    });
  });
}
