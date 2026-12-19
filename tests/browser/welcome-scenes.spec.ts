import { test, expect } from "@playwright/test";
import { characterIds, characters } from "../../src/characters";
const sceneIds = [
  "pool-deck",
  "piano-lounge",
  "sunset-deck",
  "island-beach",
  "ship-promenade",
  "moonlit-deck",
];
const hour = 3600000;

test("every welcome sailor waves as they appear and stops for reduced motion", async ({
  page,
}) => {
  const now = new Date("2026-11-15T02:00:00Z");
  await page.clock.install({ time: now });
  await page.clock.pauseAt(new Date(now.getTime() + 1000));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const mascot = page.locator(".skipper");
  const portrait = mascot.locator(".character-portrait");
  const rig = mascot.locator("canvas.sailor-rig");
  const art = mascot.locator(".mascot-art");
  await expect(mascot).toHaveAttribute("data-active", "true");
  await expect(art).toHaveCSS("transition-duration", "0.25s");
  for (const character of characterIds) {
    await expect(mascot).toHaveAccessibleName(
      `Say ahoy to ${characters[character].name}`,
    );
    await expect(portrait).toHaveAttribute("data-character", character);
    await expect(rig).toHaveAttribute("data-painted", "true");
    await expect(portrait).toHaveCSS("opacity", "0");
    // The browser runs Web Animations independently of the rotation timer.
    // Hold the idle pose still and seek the automatic wave to full reach.
    await rig.evaluate((canvas) => {
      canvas.parentElement!.getAnimations().forEach((a) => a.pause());
      const wave = canvas.getAnimations().find((a) => a.id === "hello")!;
      wave.pause();
      wave.currentTime = 0;
    });
    await page.clock.runFor(32);
    const pixels = () =>
      rig.evaluate((canvas: HTMLCanvasElement) =>
        canvas
          .getContext("2d")!
          .getImageData(266, 100, 118, 210)
          .data.reduce((sum, value, i) => (i % 4 === 3 ? sum + value : sum), 0),
      );
    const rest = await pixels();
    await rig.evaluate((canvas) => {
      const wave = canvas.getAnimations().find((a) => a.id === "hello")!;
      const timing = wave.effect!.getComputedTiming();
      wave.currentTime = timing.delay + Number(timing.duration) / 2;
    });
    await page.clock.runFor(32);
    expect(Math.abs((await pixels()) - rest), character).toBeGreaterThan(
      255 * 20,
    );
    await page.clock.fastForward((character === "skipper" ? 3000 : 2750) - 64);
    await expect(mascot).toHaveClass(/is-fading/);
    await page.clock.fastForward(250);
  }
  await expect(portrait).toHaveAttribute("data-character", "skipper");
  await expect(rig).toHaveAttribute("data-painted", "true");
  await page.screenshot({
    path: "test-results/welcome-characters.png",
    animations: "disabled",
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(rig).toHaveCount(0);
  await page.clock.fastForward(20000);
  await expect(portrait).toHaveAttribute("data-character", "skipper");
  await expect(portrait).toHaveCSS("opacity", "1");
  await expect(art).toHaveCSS("opacity", "1");
});

test("tapping the welcome sailor after the automatic wave greets the user again", async ({
  page,
}) => {
  await page.goto("/");
  const button = page.getByRole("button", { name: "Say ahoy to Skipper" });
  const rig = button.locator("canvas.sailor-rig");
  await expect(rig).toHaveAttribute("data-painted", "true");
  await rig.evaluate((canvas) =>
    canvas
      .getAnimations()
      .find((a) => a.id === "hello")!
      .finish(),
  );
  await button.press("Enter");
  await expect(button).toContainText("Ahoy, friend!");
  await expect(button.locator(".character-portrait")).toHaveAttribute(
    "data-mood",
    "merry",
  );
  await expect
    .poll(() =>
      rig.evaluate((canvas) =>
        canvas
          .getAnimations()
          .some((a) => a.id === "hello" && a.playState === "running"),
      ),
    )
    .toBe(true);
});

test("without a sailing only setup actions are available", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Open menu", exact: true }).click();
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  await expect(nav.getByRole("button")).toHaveCount(1);
  await expect(
    nav.getByRole("button", { name: "New sailing", exact: true }),
  ).toBeVisible();
  for (const name of [
    "Home",
    "Log a drink",
    "Drink log",
    "Drink passport",
    "Menus & prices",
    "Sailing & crew",
    "Your sailings",
  ])
    await expect(nav.getByRole("button", { name, exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Close dialog", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Welcome aboard", exact: true }),
  ).toBeVisible();
});

test("scene choices are not persisted: new sailings change immediately, pages change after an hour, and relaunch picks fresh", async ({
  page,
}) => {
  const initial = new Date("2026-11-14T12:00:00Z");
  await page.clock.install({ time: initial });
  await page.addInitScript(() => {
    Math.random = () =>
      Number(sessionStorage.getItem("test-scene-draw") ?? "0");
  });
  await page.goto("/");
  await page
    .getByRole("button", { name: "Take a look with sample data" })
    .click();
  const scene = page.locator(".sailing-scene");
  await expect(scene).toHaveAttribute("data-scene", "pool-deck");
  const navigate = async (name: string) => {
    await page.getByRole("button", { name: "Open menu", exact: true }).click();
    await page
      .getByRole("navigation", { name: "Main navigation" })
      .getByRole("button", { name, exact: true })
      .click();
  };
  await navigate("New sailing");
  await page.getByLabel("Sailing name", { exact: true }).fill("Another cruise");
  await page
    .getByRole("combobox", { name: "Ship", exact: true })
    .selectOption("Wonder of the Seas");
  await page.getByLabel("First day").fill("2027-02-01");
  await page.getByLabel("Last day").fill("2027-02-08");
  await page
    .getByRole("button", { name: "Create sailing", exact: true })
    .click();
  await expect(scene).not.toHaveAttribute("data-scene", "pool-deck");
  const second = await scene.getAttribute("data-scene");
  await navigate("Drink log");
  await navigate("Home");
  await expect(scene).toHaveAttribute("data-scene", second!);
  await page.clock.setSystemTime(new Date(initial.getTime() + hour + 10000));
  await navigate("Drink log");
  await navigate("Home");
  await expect(scene).not.toHaveAttribute("data-scene", second!);
  const third = await scene.getAttribute("data-scene");
  const target = (sceneIds.indexOf(third!) + 1) % sceneIds.length;
  await page.evaluate(
    (value) => sessionStorage.setItem("test-scene-draw", String(value)),
    (target + 0.5) / sceneIds.length,
  );
  await page.reload();
  await expect(scene).toHaveAttribute("data-scene", sceneIds[target]);
  expect(
    await page.evaluate(() => localStorage.getItem("sipahoy-opening-scene")),
  ).toBeNull();
});

test("all six backgrounds are readable offline and on phone layouts", async ({
  page,
  context,
}) => {
  await page.addInitScript(() => {
    Math.random = () =>
      Number(sessionStorage.getItem("test-scene-draw") ?? "0");
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page
    .getByRole("button", { name: "Take a look with sample data" })
    .click();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await context.setOffline(true);
  for (let index = 0; index < sceneIds.length; index++) {
    await page.evaluate(
      (value) => sessionStorage.setItem("test-scene-draw", String(value)),
      (index + 0.5) / sceneIds.length,
    );
    await page.reload();
    const scene = page.locator(".sailing-scene");
    await expect(scene).toHaveAttribute("data-scene", sceneIds[index]);
    expect(
      await scene
        .locator("img.scene-backdrop")
        .evaluate(async (image: HTMLImageElement) => {
          await image.decode();
          return image.naturalWidth;
        }),
    ).toBe(1536);
    await page.locator(".hero").screenshot({
      path: `test-results/scene-${sceneIds[index]}.png`,
      animations: "disabled",
    });
  }
});

test("an old persisted background cannot pin the scene on a new launch", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "sipahoy-opening-scene",
      JSON.stringify({ index: 5, lastChanged: Date.now() + 86400000 }),
    );
    Math.random = () => 0;
  });
  await page.goto("/");
  await page
    .getByRole("button", { name: "Take a look with sample data" })
    .click();
  await expect(page.locator(".sailing-scene")).toHaveAttribute(
    "data-scene",
    "pool-deck",
  );
});

test("the journal is usable while the backdrop decodes and the crew appear with it", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const decode = HTMLImageElement.prototype.decode;
    const waiting = new Promise<void>((resolve) =>
      window.addEventListener("release-backdrop", () => resolve(), {
        once: true,
      }),
    );
    HTMLImageElement.prototype.decode = async function () {
      await decode.call(this);
      if (this.classList.contains("scene-backdrop")) await waiting;
    };
  });
  await page.goto("/");
  await page
    .getByRole("button", { name: "Take a look with sample data" })
    .click();
  const scene = page.locator(".sailing-scene");
  await expect(scene).toHaveCSS("visibility", "hidden");
  await expect(scene).toHaveAttribute("data-active", "false");
  await expect(page.getByRole("button", { name: "Log a drink" })).toBeEnabled();
  await page.evaluate(() =>
    window.dispatchEvent(new Event("release-backdrop")),
  );
  await expect(scene).toBeVisible();
  await expect(scene.locator(".sailor-face").first()).toBeVisible();
});

test("welcome rotation skips a character that cannot decode", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const decode = HTMLImageElement.prototype.decode;
    HTMLImageElement.prototype.decode = function () {
      return this.src.endsWith("/characters/sunny.webp")
        ? Promise.reject(new DOMException("Failed to decode", "EncodingError"))
        : decode.call(this);
    };
  });
  await page.goto("/");
  const portrait = page.locator(".skipper .character-portrait");
  await expect(portrait).toHaveAttribute("data-character", "skipper");
  await expect(portrait).toHaveAttribute("data-character", "pip", {
    timeout: 9000,
  });
});
