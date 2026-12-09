import { test, expect } from "@playwright/test";
import { readFileSync, readdirSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import type { ShipPhoto } from "../../src/shipArtwork";
const artwork = JSON.parse(
  readFileSync("src/data/ship-artwork.json", "utf8"),
) as Record<string, ShipPhoto>;

for (const width of [320, 390, 1280]) {
  test(`credits are accessible at ${width}px and return focus`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/");
    await expect(page.locator("footer")).toHaveCount(0);
    const opener = page.getByRole("button", { name: "Open menu", exact: true });
    await opener.click();
    await page
      .getByRole("button", { name: "Licenses & Credits", exact: true })
      .click();
    const dialog = page.getByRole("dialog", {
      name: "Licenses & Credits",
      exact: true,
    });
    await expect(
      dialog.getByRole("heading", { name: "Licenses & Credits", exact: true }),
    ).toBeFocused();
    await expect(dialog).toContainText(
      "not affiliated with or endorsed by Royal Caribbean",
    );
    await expect(dialog).toContainText(
      "The MIT license does not cover third-party photos",
    );
    expect(
      await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    for (const [ship, photo] of Object.entries(artwork)) {
      const credit = dialog.locator("section").filter({
        has: page.getByRole("heading", { name: ship, exact: true }),
      });
      await expect(credit).toContainText(photo.creator);
      await expect(
        credit.getByRole("link", { name: photo.sourceTitle, exact: true }),
      ).toHaveAttribute("href", photo.source);
      await expect(
        credit.getByRole("link", { name: photo.license, exact: true }),
      ).toHaveAttribute("href", photo.licenseUrl);
      await expect(credit).toContainText("AI-assisted");
      await expect(credit).toContainText(photo.setting);
    }
    for (const [name, file] of [
      ["MIT License", "LICENSE.txt"],
      ["Third-party notices", "THIRD_PARTY_NOTICES.txt"],
    ]) {
      const link = dialog.getByRole("link", { name, exact: true });
      await expect(link).toHaveAttribute("href", `/${file}`);
      expect((await page.request.get(`/${file}`)).ok()).toBe(true);
    }
    if (width === 390) {
      await page.screenshot({
        path: "test-results/licenses-mobile.png",
        animations: "disabled",
      });
    }
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(opener).toBeFocused();
    await opener.click();
    await page
      .getByRole("button", { name: "Licenses & Credits", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Close dialog", exact: true })
      .click();
    await expect(opener).toBeFocused();
  });
}

test("production output and precache contain no retired fleet images", () => {
  const files = readdirSync("dist", { recursive: true }) as string[];
  expect(files.filter((file) => file.startsWith("ships/"))).toEqual([]);
  expect(readFileSync("dist/sw.js", "utf8")).not.toContain('url:"ships/');
  expect(readFileSync("dist/THIRD_PARTY_NOTICES.txt", "utf8")).not.toContain(
    "assets.dm.rccl.com",
  );
});

test("upgrading the PWA purges retired photos and keeps credits and ships offline", async ({
  page,
  context,
}) => {
  // Install a previous-release worker and seed its cache before loading the new app.
  let legacy = true;
  // Worker script requests bypass Playwright page routing. Serve the old and new
  // workers from a real origin so registration.update exercises the browser.
  const server = createServer(async (request, response) => {
    if (legacy && request.url === "/sw.js") {
      response.writeHead(200, { "Content-Type": "application/javascript" });
      response.end(`self.addEventListener('install', () => self.skipWaiting());
        self.addEventListener('activate', event => event.waitUntil((async () => {
          const cache = await caches.open('legacy-sipahoy');
          for (const file of ['star.webp', 'wonder.webp', 'hero.webp']) {
            await cache.put(new URL('ships/' + file, self.registration.scope), new Response('retired promotional photo'));
          }
          await cache.put(new URL('keep.txt', self.registration.scope), new Response('unrelated entry'));
          await self.clients.claim();
        })()));`);
      return;
    }
    const upstream = await fetch(`http://127.0.0.1:4173${request.url}`);
    response.writeHead(upstream.status, {
      "Content-Type":
        upstream.headers.get("content-type") ?? "application/octet-stream",
    });
    response.end(Buffer.from(await upstream.arrayBuffer()));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    await page.goto(
      `http://127.0.0.1:${(server.address() as AddressInfo).port}/`,
    );
    await page.evaluate(async () => {
      await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
    });
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    expect(
      await page.evaluate(
        async () => !!(await caches.match("/ships/star.webp")),
      ),
    ).toBe(true);
    await page
      .getByRole("button", { name: "Take a look with sample data" })
      .click();
    await expect(
      page.getByRole("button", { name: /^Change sailing:/ }),
    ).toContainText("A little Caribbean escape");
    legacy = false;
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      await registration!.update();
    });
    await expect
      .poll(() =>
        page.evaluate(async () => {
          const registration = await navigator.serviceWorker.getRegistration();
          // Workbox may activate the update itself when it detects an external
          // (older, non-Workbox) worker. Handle either lifecycle without a race.
          registration?.waiting?.postMessage({ type: "SKIP_WAITING" });
          const requests = (
            await Promise.all(
              (await caches.keys()).map(async (name) =>
                (await caches.open(name)).keys(),
              ),
            )
          ).flat();
          return requests.every(
            (request) =>
              !/\/ships\/[^/]+\.webp/.test(new URL(request.url).pathname),
          );
        }),
      )
      .toBe(true);
    const retired = await page.evaluate(async () => {
      const requests = (
        await Promise.all(
          (await caches.keys()).map(async (name) =>
            (await caches.open(name)).keys(),
          ),
        )
      ).flat();
      return requests
        .filter((request) =>
          /\/ships\/[^/]+\.webp/.test(new URL(request.url).pathname),
        )
        .map((request) => request.url);
    });
    expect(retired).toEqual([]);
    expect(
      await page.evaluate(async () => !!(await caches.match("/keep.txt"))),
    ).toBe(true);
    await context.setOffline(true);
    await page.reload();
    await expect(
      page.getByRole("button", { name: /^Change sailing:/ }),
    ).toContainText("A little Caribbean escape");
    await expect(
      page
        .getByRole("button", { name: /^Change sailing:/ })
        .locator(".ship-artwork img"),
    ).toHaveJSProperty("naturalWidth", 1672);
    await page.getByRole("button", { name: "Open menu", exact: true }).click();
    await page
      .getByRole("button", { name: "Licenses & Credits", exact: true })
      .click();
    await expect(
      page.getByRole("dialog", { name: "Licenses & Credits", exact: true }),
    ).toBeVisible();
    for (const file of ["LICENSE.txt", "THIRD_PARTY_NOTICES.txt"]) {
      expect(
        await page.evaluate(async (file) => (await fetch(`/${file}`)).ok, file),
      ).toBe(true);
    }
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
});
