import { test, expect, type Locator } from "@playwright/test";
import { navigate } from "./navigation";

async function expectFrame(actor: Locator, column: number, row: number) {
  await expect(actor.locator(".sailor-motion")).toHaveCSS("opacity", "1");
  await expect(actor.locator(".sailor-rest")).toHaveCSS("opacity", "0");
  const frame = await actor.locator(".sailor-motion img").evaluate((image) => {
    const style = getComputedStyle(image);
    const matrix = new DOMMatrix(style.transform);
    return [
      (-4 * matrix.e) / parseFloat(style.width),
      (-3 * matrix.f) / parseFloat(style.height),
    ];
  });
  expect(frame[0]).toBeCloseTo(column);
  expect(frame[1]).toBeCloseTo(row);
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 760 });
  await page.addInitScript(() => {
    Math.random = () => 0;
  });
  await page.clock.setFixedTime(new Date("2026-12-12T03:00:00Z"));
  await page.goto("/");
  await page
    .getByRole("button", { name: "Take a look with sample data" })
    .click();
});

test("rally, pause, resume, automatic and manual changes share the scene clock", async ({
  page,
}) => {
  const stage = page.locator(".sailing-scene");
  const show = stage.locator(".cruise-show");
  const timing = () =>
    show.evaluate((svg) => {
      const end = (a: Animation) =>
        Number(a.effect!.getComputedTiming().endTime);
      const action = Math.max(
        ...Array.from(svg.children).flatMap((el) =>
          el.getAnimations().map(end),
        ),
      );
      return { action, rest: end(svg.getAnimations()[0]) - action };
    });
  const next = stage.getByRole("button", { name: "Next activity" });
  await expect(show).toHaveAttribute("data-activity", "volley");
  await expect(stage).toHaveAttribute("data-active", "true");
  expect(await timing()).toEqual({ action: 9000, rest: 8000 });
  // Inspect an actual contact, including the full cheer and the ball above the sailor.
  await stage.getByRole("button", { name: "Pause scene" }).click();
  await expect(next).toBeDisabled();
  await expect
    .poll(() =>
      stage.evaluate((el) =>
        el
          .getAnimations({ subtree: true })
          .every((a) => a.playState === "paused" || a.playState === "finished"),
      ),
    )
    .toBe(true);
  await stage.evaluate((el) =>
    el.getAnimations({ subtree: true }).forEach((a) => {
      // Finished tracks drop out of getAnimations(). Seek forward to the ninth
      // contact so a slow browser can still inspect every layer of the jump.
      a.currentTime = 8100;
    }),
  );
  const ball = show.locator('[data-prop="ball"]');
  await expect(ball).toHaveCSS("opacity", "1");
  const actor = stage.locator(".sailor-actor").first();
  await expect(actor).not.toHaveCSS("transform", "none");
  const cheerProgress = () =>
    actor.locator(".skipper-rig").evaluate(
      (canvas) =>
        canvas
          .getAnimations()
          .find(
            (a) =>
              a.id === "cheer" &&
              a.effect!.getComputedTiming().progress != null,
          )
          ?.effect!.getComputedTiming().progress ?? 0,
    );
  await expect.poll(cheerProgress).toBeCloseTo(340 / 720);
  await page.setViewportSize({ width: 320, height: 760 });
  await expect
    .poll(async () => {
      const a = await actor.boundingBox();
      const b = await ball.boundingBox();
      return Math.abs(a!.x + a!.width / 2 - b!.x - b!.width / 2);
    })
    .toBeLessThan(20);
  await expect.poll(cheerProgress).toBeCloseTo(340 / 720);
  await stage.getByRole("button", { name: "Play scene" }).click();
  await expect(next).toBeEnabled();
  await show.evaluate((svg) => svg.getAnimations()[0].finish());
  await expect(show).toHaveAttribute("data-activity", "bubbles");
  expect((await timing()).action).toBeGreaterThan(8000);
  await page.evaluate(() => {
    Math.random = () => 0.99;
  });
  await next.click();
  await expect(show).toHaveAttribute("data-activity", "stowaway");
  await expect(show.locator('[data-prop="porter"]')).toHaveCSS("opacity", "1");
  await next.click();
  await expect(show).toHaveAttribute("data-activity", "balloons");
  expect((await timing()).rest).toBeCloseTo(21860);
  await expect(show.locator('[data-prop="balloon"]')).toHaveCount(20);
});

test("bubbles drift in from the edges and confetti falls from above", async ({
  page,
}) => {
  const stage = page.locator(".sailing-scene");
  const show = stage.locator(".cruise-show");
  const next = stage.getByRole("button", { name: "Next activity" });
  const paths = () =>
    show.evaluate((svg) =>
      Array.from(svg.querySelectorAll("[data-prop]"), (piece) => {
        const effect = piece.getAnimations()[0].effect as KeyframeEffect;
        const frames = effect.getKeyframes();
        const start = new DOMMatrix(String(frames[0].transform));
        const end = new DOMMatrix(String(frames[frames.length - 1].transform));
        return {
          prop: piece.getAttribute("data-prop"),
          fromLeft: start.e < 0,
          fromRight: start.e > svg.clientWidth,
          fromAbove: start.f < 0,
          throughBottom: end.f > svg.clientHeight,
        };
      }),
    );

  await next.click();
  await expect(show).toHaveAttribute("data-activity", "bubbles");
  const bubbles = await paths();
  for (const bubble of bubbles) {
    expect(bubble.prop).toBe("bubble");
    expect(bubble.fromLeft || bubble.fromRight || bubble.fromAbove).toBe(true);
  }
  expect(bubbles.some((b) => b.fromAbove)).toBe(true);
  expect(bubbles.some((b) => b.fromLeft)).toBe(true);
  expect(bubbles.some((b) => b.fromRight)).toBe(true);

  await next.click();
  await expect(show).toHaveAttribute("data-activity", "confetti");
  const pieces = await paths();
  expect(pieces.length).toBeGreaterThan(0);
  for (const piece of pieces) {
    expect(piece).toMatchObject({
      prop: "confetti",
      fromAbove: true,
      throughBottom: true,
    });
  }
});

test("offscreen scenes stop, manual pause survives navigation and reduced motion removes the show", async ({
  page,
}) => {
  const stage = page.locator(".sailing-scene");
  await expect(stage).toHaveAttribute("data-active", "true");
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(stage).toHaveAttribute("data-active", "false");
  await expect
    .poll(() =>
      stage
        .locator(".cruise-show")
        .evaluate((el) => el.getAnimations()[0].playState),
    )
    .toBe("paused");
  await stage.scrollIntoViewIfNeeded();
  await expect(stage).toHaveAttribute("data-active", "true");
  await stage.getByRole("button", { name: "Pause scene" }).click();
  await navigate(page, "Drink log");
  await navigate(page, "Overview");
  await expect(stage.getByRole("button", { name: "Play scene" })).toBeVisible();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(
    stage.locator(
      ".cruise-show, .scenery, .scene-controls, .sailor-motion, .skipper-rig",
    ),
  ).toHaveCount(0);
  await expect
    .poll(() =>
      stage.evaluate((el) => el.getAnimations({ subtree: true }).length),
    )
    .toBe(0);
  const greet = stage.getByRole("button", { name: /Say hello to/ }).first();
  await greet.click();
  await expect(greet.locator(".sailor-hello")).toBeVisible();
});

test("offline waves step through both rows and return to the current mood", async ({
  page,
  context,
}) => {
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  const scene = page.locator(".sailing-scene");
  await expect(scene.locator(".cruise-show")).toHaveAttribute(
    "data-activity",
    "volley",
  );
  await page.evaluate(() => {
    Math.random = () => 0.53;
  });
  await scene.getByRole("button", { name: "Next activity" }).click();
  await expect(scene.locator(".cruise-show")).toHaveAttribute(
    "data-activity",
    "wave",
  );
  await scene.getByRole("button", { name: "Pause scene" }).click();
  await expect(scene.locator(".skipper-rig")).toHaveAttribute(
    "data-painted",
    "true",
  );
  const actor = scene.locator(".sailor-actor").nth(1);
  const seek = (time: number) =>
    actor.evaluate((el, time) => {
      el.getAnimations({ subtree: true }).forEach((track) => {
        track.currentTime = time + 360; // Pip follows Skipper by one beat.
      });
    }, time);
  await seek(590);
  await expectFrame(actor, 1, 0);
  await seek(1550);
  await expectFrame(actor, 3, 0);
  await seek(2650);
  await expect(actor.locator(".sailor-rest")).toHaveCSS("opacity", "1");
  await seek(3970);
  await expectFrame(actor, 3, 1);
  await seek(5100);
  await expect(actor.locator(".sailor-motion")).toHaveCSS("opacity", "0");
  await expect(actor.locator(".sailor-rest")).toHaveCSS("opacity", "1");
  await expect(actor.locator(".character-portrait")).toHaveAttribute(
    "data-mood",
    "ready",
  );
});

test("Skipper bends continuously between poses and freezes on pause", async ({
  page,
}) => {
  const stage = page.locator(".sailing-scene");
  const canvas = stage.locator(".skipper-rig");
  await expect(canvas).toHaveAttribute("data-painted", "true");
  // Seek late in the rally to avoid a race with the first contact. Sample
  // the upper left tentacle, away from the breathing head and blinking eyes.
  const samples = await canvas.evaluate(async (el: HTMLCanvasElement) => {
    const tracks = el
      .closest(".sailing-scene")!
      .getAnimations({ subtree: true });
    for (const track of tracks) track.pause();
    const heights: number[] = [];
    for (let t = 7760; t <= 8000; t += 20) {
      for (const track of tracks) track.currentTime = t;
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
      const pixels = el.getContext("2d")!.getImageData(0, 110, 75, 160).data;
      const first = pixels.findIndex((alpha, i) => i % 4 === 3 && alpha > 128);
      heights.push(Math.floor(first / (75 * 4)));
    }
    return heights;
  });
  expect(new Set(samples).size).toBeGreaterThan(7);
  expect(samples[0] - samples.at(-1)!).toBeGreaterThan(50);
  await stage.getByRole("button", { name: "Pause scene" }).click();
  const frozen = () =>
    canvas.evaluate((el: HTMLCanvasElement) => el.toDataURL());
  const before = await frozen();
  await page.waitForTimeout(150);
  expect((await frozen()) === before).toBe(true);
});

test("pausing a greeting keeps the same wave when the show resumes", async ({
  page,
}) => {
  const stage = page.locator(".sailing-scene");
  const rig = stage.locator(".skipper-rig");
  await expect(rig).toHaveAttribute("data-painted", "true");
  await stage.getByRole("button", { name: "Say hello to Alex" }).press("Enter");
  const wave = await rig.evaluateHandle((canvas) =>
    canvas.getAnimations().find((animation) => animation.id === "hello")!,
  );
  await stage.getByRole("button", { name: "Pause scene" }).click();
  await expect.poll(() => wave.evaluate((a) => a.playState)).toBe("paused");
  await expect(stage.locator(".sailor-hello")).toHaveCount(0);
  await stage.getByRole("button", { name: "Play scene" }).click();
  await expect.poll(() => wave.evaluate((a) => a.playState)).toBe("running");
});
