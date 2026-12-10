import { test, expect, type Page } from "@playwright/test";
import { navigate, openBackups } from "./navigation";

async function openInstall(page: Page) {
  await page.getByRole("button", { name: "Open menu" }).click();
  await page
    .getByRole("button", { name: "Install SipAhoy", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Install SipAhoy" }),
  ).toBeVisible();
}
async function offerInstall(
  page: Page,
  outcome: "accepted" | "dismissed" | "error",
) {
  await page.evaluate((outcome) => {
    const event = new Event("beforeinstallprompt", { cancelable: true });
    Object.assign(event, {
      prompt: async () => {
        if (outcome === "error") throw new Error("Unavailable");
      },
      userChoice: Promise.resolve({ outcome }),
    });
    window.dispatchEvent(event);
  }, outcome);
}

test("clean header, menu backups, and installation instructions fit a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/");
  await expect(page.locator(".topbar").getByRole("button")).toHaveCount(2);
  await expect(
    page.getByRole("button", { name: "Backups and exports" }),
  ).toHaveCount(0);
  await openBackups(page);
  await expect(
    page.getByRole("dialog", { name: "Backups & exports" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close dialog" }).click();
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(page.getByText("Good days, great company.")).toHaveCount(0);
  await page.screenshot({
    path: "test-results/install-menu.png",
    animations: "disabled",
  });
  await page
    .getByRole("button", { name: "Install SipAhoy", exact: true })
    .click();
  const guide = page.getByRole("dialog", { name: "Install SipAhoy" });
  for (const platform of ["ios", "android", "desktop", "safari"]) {
    await page
      .getByLabel("Installation instructions for")
      .selectOption(platform);
    await expect(guide.locator(".install-steps li")).toHaveCount(3);
    expect(await guide.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
      true,
    );
    await expect(
      guide.getByRole("link", { name: /installation guide/ }),
    ).toHaveAttribute("href", /^https:\/\/support\.(apple|google)\.com\//);
  }
  await page.getByLabel("Installation instructions for").selectOption("ios");
  await expect(guide).toContainText("Add to Home Screen");
  await expect(guide).toContainText("Open as Web App");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "test-results/install-iphone.png",
    animations: "disabled",
  });
});

test("native install prompt is optional, one-use, and handles dismissal, errors, and installation", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Open menu" })).toBeVisible();
  await offerInstall(page, "dismissed");
  await openInstall(page);
  await page.getByRole("button", { name: "Install now" }).click();
  await expect(page.getByRole("status")).toContainText("install later");
  await expect(page.getByRole("button", { name: "Install now" })).toHaveCount(
    0,
  );
  await offerInstall(page, "error");
  await page.getByRole("button", { name: "Install now" }).click();
  await expect(page.getByRole("alert")).toContainText("steps below");
  await offerInstall(page, "accepted");
  await page.getByRole("button", { name: "Install now" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Installation requested",
  );
  await page.evaluate(() => window.dispatchEvent(new Event("appinstalled")));
  await expect(
    page.getByRole("heading", { name: "You’re all set" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close dialog" }).click();
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(
    page.getByRole("button", { name: "Install SipAhoy", exact: true }),
  ).toHaveCount(0);
});

for (const mode of ["ios", "standalone"]) {
  test(`installation entry is hidden in an installed ${mode} app`, async ({
    page,
  }) => {
    await page.addInitScript((mode) => {
      if (mode === "ios")
        Object.defineProperty(navigator, "standalone", { value: true });
      else {
        const original = window.matchMedia.bind(window);
        window.matchMedia = (query) => {
          const result = original(query);
          if (query === "(display-mode: standalone)")
            Object.defineProperty(result, "matches", { value: true });
          return result;
        };
      }
    }, mode);
    await page.goto("/");
    await page.getByRole("button", { name: "Open menu" }).click();
    await expect(
      page.getByRole("button", { name: "Install SipAhoy", exact: true }),
    ).toHaveCount(0);
  });
}

async function simulateIOS(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "userAgent", {
      value:
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1",
    });
  });
}

test("iOS offers home-screen guidance, remembers dismissal, and keeps manual installation available", async ({
  page,
}) => {
  await simulateIOS(page);
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/");
  const offer = page.getByRole("complementary", {
    name: "Add SipAhoy to your Home Screen",
  });
  await expect(offer).toBeVisible();
  expect(await offer.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
  await offer.getByRole("button", { name: "Show me how" }).click();
  const guide = page.getByRole("dialog", { name: "Install SipAhoy" });
  await expect(guide).toContainText("Share menu");
  await expect(guide.getByRole("button", { name: "Install now" })).toHaveCount(
    0,
  );
  await expect(page.getByLabel("Installation instructions for")).toHaveValue(
    "ios",
  );
  await page.getByRole("button", { name: "Close dialog" }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: "Open menu" })).toBeVisible();
  await expect(offer).toHaveCount(0);
  await openInstall(page);
  await expect(guide).toContainText("Add to Home Screen");
  await page.getByRole("button", { name: "Close dialog" }).click();
  await page.evaluate(() =>
    localStorage.removeItem("sipahoy-ios-install-dismissed"),
  );
  await page.reload();
  await offer.getByRole("button", { name: "Not now" }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: "Open menu" })).toBeVisible();
  await expect(offer).toHaveCount(0);
});

test("iOS home-screen windows never show the installation offer", async ({
  page,
}) => {
  await simulateIOS(page);
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "standalone", { value: true }),
  );
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Open menu" })).toBeVisible();
  await expect(
    page.getByRole("complementary", {
      name: "Add SipAhoy to your Home Screen",
    }),
  ).toHaveCount(0);
});

test("iOS scrolls below the fixed navigation bar and preserves sheet gestures", async ({
  page,
}) => {
  await simulateIOS(page);
  await page.setViewportSize({ width: 390, height: 600 });
  await page.goto("/");
  await page
    .getByRole("button", { name: "Take a look with sample data" })
    .click();
  const content = page.locator("main .content");
  const header = page.locator(".topbar");
  await expect(content).toHaveCSS("overscroll-behavior-y", "contain");
  await expect(page.locator("html")).toHaveCSS("overscroll-behavior-y", "none");

  const pullIsCanceled = (target: Element) => {
    const pullEvent = (type: string, clientY: number) =>
      new TouchEvent(type, {
        bubbles: true,
        cancelable: true,
        touches: [new Touch({ identifier: 0, target, clientX: 100, clientY })],
      });
    target.dispatchEvent(pullEvent("touchstart", 100));
    const canceled = !target.dispatchEvent(pullEvent("touchmove", 140));
    target.dispatchEvent(new TouchEvent("touchend", { bubbles: true }));
    return canceled;
  };
  expect(await content.evaluate(pullIsCanceled)).toBe(false);
  const headerTop = (await header.boundingBox())!.y;
  await content.hover();
  await page.mouse.wheel(0, 400);
  await expect
    .poll(() => content.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(0);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  expect((await header.boundingBox())!.y).toBe(headerTop);

  await page.getByRole("button", { name: "Open menu" }).click();
  const dialog = page.getByRole("dialog", { name: "All aboard" });
  const sheet = dialog.locator(".sheet-content");
  await expect(sheet).toHaveCSS("overscroll-behavior-y", "contain");
  await expect(sheet).toHaveCSS("touch-action", "pan-y pinch-zoom");
  expect(await sheet.evaluate(pullIsCanceled)).toBe(false);
  await expect(
    dialog.getByRole("button", { name: "Expand navigation menu" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  expect(await content.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  expect((await header.boundingBox())!.y).toBe(headerTop);
  await page.getByRole("button", { name: "Open menu" }).click();
  await dialog.getByRole("button", { name: "Drink log" }).click();
  await expect.poll(() => content.evaluate((el) => el.scrollTop)).toBe(0);
});

test("phone cutouts leave room for header, page, and sheet controls", async ({
  page,
}) => {
  await simulateIOS(page);
  await page.setViewportSize({ width: 667, height: 375 });
  await page.goto("/");
  await page.locator("html").evaluate((element) => {
    element.style.setProperty("--left-safe-spacing", "55px");
    element.style.setProperty("--right-safe-spacing", "34px");
  });
  const verifyInsets = async (selector: string) => {
    const container = page.locator(selector);
    await expect(container).toHaveCSS("padding-left", "55px");
    await expect(container).toHaveCSS("padding-right", "34px");
  };
  await verifyInsets(".topbar");
  await verifyInsets(".content");
  await page.getByRole("button", { name: "Open menu" }).click();
  await verifyInsets("dialog[data-sheet]");
});

test("iOS uses instructions even when native sharing is available", async ({
  page,
}) => {
  await simulateIOS(page);
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "share", {
      value: async () => {
        throw new Error("Sharing must not be used for installation");
      },
    }),
  );
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Open Share", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Show me how" }).click();
  const guide = page.getByRole("dialog", { name: "Install SipAhoy" });
  await expect(guide).toContainText("Add to Home Screen");
  await expect(
    guide.getByRole("button", { name: "Open Share", exact: true }),
  ).toHaveCount(0);
});

test("installation icons cover the complete square and all manifest candidates support masking", async ({
  page,
}) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const touchLink = document.querySelector<HTMLLinkElement>(
      'link[rel="apple-touch-icon"]',
    )!;
    const manifestLink = document.querySelector<HTMLLinkElement>(
      'link[rel="manifest"]',
    )!;
    const manifest = await (await fetch(manifestLink.href)).json();
    const icons = manifest.icons as {
      src: string;
      purpose: string;
      sizes: string;
    }[];
    const touchLinks = [
      ...document.querySelectorAll<HTMLLinkElement>(
        'link[rel="apple-touch-icon"]',
      ),
    ];
    const urls = [
      ...touchLinks.map((link) => link.href),
      ...icons.map((icon) => new URL(icon.src, manifestLink.href).href),
    ];
    const corners = await Promise.all(
      urls.map(async (url) => {
        const image = new Image();
        image.src = url;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = image.width;
        canvas.height = image.height;
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(image, 0, 0);
        return [
          [0, 0],
          [image.width - 1, 0],
          [0, image.height - 1],
          [image.width - 1, image.height - 1],
        ].map(([x, y]) => [...ctx.getImageData(x, y, 1, 1).data]);
      }),
    );
    const colorTypes = await Promise.all(
      urls.map(
        async (url) =>
          new Uint8Array(await (await fetch(url)).arrayBuffer())[25],
      ),
    );
    return {
      touch: touchLink.href,
      icons,
      corners,
      colorTypes,
      sizes: touchLinks.map((link) => link.sizes.value),
    };
  });
  expect(result.touch).toContain("apple-touch-icon-180.png");
  expect(result.sizes).toEqual([
    "",
    "120x120",
    "152x152",
    "167x167",
    "180x180",
  ]);
  expect(result.colorTypes.every((type) => type === 2)).toBe(true);
  expect(result.icons.some((icon) => icon.sizes === "1024x1024")).toBe(true);
  expect(
    result.icons.every((icon) => icon.purpose.split(" ").includes("maskable")),
  ).toBe(true);
  for (const icon of result.corners)
    for (const pixel of icon) expect(pixel).toEqual([49, 86, 245, 255]);
});

test("iOS restores the root viewport after keyboard dismissal without resetting the drink log", async ({
  page,
}) => {
  await simulateIOS(page);
  await page.setViewportSize({ width: 390, height: 600 });
  await page.goto("/");
  await page
    .getByRole("button", { name: "Take a look with sample data" })
    .click();
  await navigate(page, "Drink log");

  const search = page.getByRole("searchbox", { name: "Search drink log" });
  await search.fill("a");
  await page.evaluate(() => {
    const viewport = window.visualViewport!;
    let keyboardOpen = false;
    let offset = 0;
    let resets = 0;
    Object.defineProperties(viewport, {
      height: {
        get: () =>
          document.documentElement.clientHeight - (keyboardOpen ? 280 : 0),
      },
      offsetTop: { get: () => offset },
    });
    const originalScrollTo = window.scrollTo.bind(window);
    window.scrollTo = ((options: ScrollToOptions) => {
      if (options?.top === 0 && offset !== 0) {
        resets++;
        offset = 0;
        document.documentElement.dataset.viewportResets = String(resets);
      }
      originalScrollTo(options);
    }) as typeof window.scrollTo;

    document.addEventListener("test-keyboard-open", () => {
      keyboardOpen = true;
      offset = 120;
      viewport.dispatchEvent(new Event("resize"));
      viewport.dispatchEvent(new Event("scroll"));
    });
    document.addEventListener("test-keyboard-dismissed", () => {
      keyboardOpen = false;
      viewport.dispatchEvent(new Event("resize"));
    });
  });
  const root = page.locator("html");
  const menu = page.getByRole("button", { name: "Open menu" });
  const content = page.locator("main .content");
  for (const [cycle, blur] of [
    [1, false],
    [2, true],
  ] as const) {
    await search.focus();
    const scrollTop = await content.evaluate((el) => {
      el.scrollTop = 70;
      return el.scrollTop;
    });
    await page.evaluate(() => {
      document.dispatchEvent(new Event("test-keyboard-open"));
    });
    if (blur) await search.blur();
    await page.evaluate(() => new Promise(requestAnimationFrame));
    if (cycle === 1)
      await expect(root).not.toHaveAttribute("data-viewport-resets");
    else await expect(root).toHaveAttribute("data-viewport-resets", "1");

    await page.evaluate(() => {
      document.dispatchEvent(new Event("test-keyboard-dismissed"));
    });
    await expect(root).toHaveAttribute("data-viewport-resets", String(cycle));
    await expect(search).toHaveValue("a");
    expect(await content.evaluate((el) => el.scrollTop)).toBe(scrollTop);
    await menu.click();
    await expect(
      page.getByRole("dialog", { name: "All aboard" }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
  }

  await navigate(page, "New sailing");
  const editor = page.getByRole("dialog", { name: "Create sailing" });
  const name = editor.getByLabel("Sailing name");
  await name.fill("Keyboard recovery");
  await page.evaluate(() => {
    document.dispatchEvent(new Event("test-keyboard-open"));
  });
  await page.evaluate(() => new Promise(requestAnimationFrame));
  await name.blur();
  await page.evaluate(() => {
    document.dispatchEvent(new Event("test-keyboard-dismissed"));
  });
  await expect(root).toHaveAttribute("data-viewport-resets", "3");
  await expect(name).toHaveValue("Keyboard recovery");
  await editor.getByRole("button", { name: "Close dialog" }).click();
  await menu.click();
  await expect(page.getByRole("dialog", { name: "All aboard" })).toBeVisible();
});
