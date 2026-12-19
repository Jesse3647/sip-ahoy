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

test("keeps the iPhone wordmark hidden until it can animate without a layout jump", async ({
  page,
}) => {
  const { userAgent, viewport } = devices["iPhone 13"];
  await page.addInitScript((agent) => {
    Object.defineProperty(navigator, "userAgent", { value: agent });
  }, userAgent);
  await emulateInstalledMode(page, "navigator.standalone");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize(viewport);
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
  const mark = page.locator("#launch-mark");
  await expect(splash).toBeVisible();
  await expect(mark).toBeHidden();

  const height = viewport.height - 40;
  await page.setViewportSize({ width: viewport.width, height });
  await splash.evaluate((el) => {
    const observer = new MutationObserver(() => {
      if (!el.classList.contains("animating")) return;
      observer.disconnect();
      el.getAnimations()
        .find(
          (animation) =>
            animation instanceof CSSAnimation &&
            animation.animationName === "launch-reveal",
        )
        ?.pause();
    });
    observer.observe(el, { attributes: true, attributeFilter: ["class"] });
  });
  release();
  await expect(mark).toBeVisible();
  const position = (await mark.boundingBox())!;
  expect(position.y + position.height / 2).toBeCloseTo(height / 2);
  const readOrigin = () =>
    splash.evaluate((el) => el.style.getPropertyValue("--ball-origin"));
  const origin = await readOrigin();

  await page.setViewportSize({ width: viewport.width, height: height - 30 });
  const resizedPosition = (await mark.boundingBox())!;
  expect(resizedPosition.x).toBeCloseTo(position.x);
  expect(resizedPosition.y).toBeCloseTo(position.y);
  expect(await readOrigin()).toBe(origin);
  const mascot = page.locator(".skipper");
  const rig = mascot.locator("canvas.sailor-rig");
  await expect(rig).toHaveAttribute("data-painted", "true");
  await expect(mascot).toHaveAttribute("data-active", "false");
  expect(await rig.evaluate((el) => el.getAnimations().length)).toBe(0);
  await page.keyboard.press("Escape");
  await expect(splash).toHaveCount(0);
  await expect(mascot).toHaveAttribute("data-active", "true");
  await expect
    .poll(() =>
      rig.evaluate((el) => el.getAnimations().some((a) => a.id === "hello")),
    )
    .toBe(true);
});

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

test("native iPhone startup frames contain only the splash background", async ({
  page,
}) => {
  await page.goto("/");
  const frames = await page
    .locator('link[rel="apple-touch-startup-image"]')
    .evaluateAll(async (links) => {
      const iPhone13 = links.filter((link) =>
        /(?:1170x2532|2532x1170)\.png$/.test((link as HTMLLinkElement).href),
      );
      return Promise.all(
        iPhone13.map(async (link) => {
          const image = await createImageBitmap(
            await (await fetch((link as HTMLLinkElement).href)).blob(),
          );
          const canvas = new OffscreenCanvas(image.width, image.height);
          const context = canvas.getContext("2d")!;
          context.drawImage(image, 0, 0);
          const { data } = context.getImageData(
            0,
            0,
            image.width,
            image.height,
          );
          const lavender = [241, 238, 255, 255];
          return data.every((value, index) => value === lavender[index % 4]);
        }),
      );
    });
  expect(frames).toEqual([true, true]);
});
