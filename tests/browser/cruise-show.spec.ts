import { test, expect } from "@playwright/test";
import { navigate } from "./navigation";

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 760 });
  await page.addInitScript(() => {
    Math.random = () => 0;
  });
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
  // Inspect an actual contact, including the raised-arm pose and the ball above the sailor.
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
      a.currentTime = 900;
    }),
  );
  const ball = show.locator('[data-prop="ball"]');
  await expect(ball).toHaveCSS("opacity", "1");
  const actor = stage.locator(".sailor-actor").first();
  await expect(actor).not.toHaveCSS("transform", "none");
  await expect(actor.locator(".character-portrait")).toHaveCSS(
    "background-position",
    "100% 0%",
  );
  await page.setViewportSize({ width: 320, height: 760 });
  await expect
    .poll(async () => {
      const a = await actor.boundingBox();
      const b = await ball.boundingBox();
      return Math.abs(a!.x + a!.width / 2 - b!.x - b!.width / 2);
    })
    .toBeLessThan(20);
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
    stage.locator(".cruise-show, .scenery, .scene-controls"),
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
