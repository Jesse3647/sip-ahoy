import { expect, test } from "vitest";
import { expression, extension } from "../src/scene/rig";
import { tentacle } from "../src/scene/skipperRig";

const idle = { left: 0, right: 0, cheer: 0, hello: 0 };

test("the tip follows the shoulder without stretching or popping on release", () => {
  const arm = (left: number) => tentacle({ ...idle, left }, "left", 0);
  const lengths = (joints: ReturnType<typeof arm>) =>
    joints
      .slice(1)
      .map(({ x, y }, i) => Math.hypot(x - joints[i].x, y - joints[i].y));
  const rest = lengths(arm(0));
  for (let i = 0; i <= 100; i++) {
    lengths(arm(i / 100)).forEach((d, j) => expect(d).toBeCloseTo(rest[j], 8));
  }
  expect(arm(0.05)[1].angle).not.toEqual(arm(0)[1].angle);
  expect(arm(1)).toEqual(arm(0));
});

test("a greeting blends with an existing cheer and leaves the left arm alone", () => {
  const waving = { ...idle, hello: 0.5 };
  expect(tentacle(waving, "left", 0)).toEqual(tentacle(idle, "left", 0));
  expect(tentacle(waving, "right", 0)).not.toEqual(tentacle(idle, "right", 0));
  const cheering = { ...idle, cheer: 0.5 };
  expect(tentacle({ ...waving, cheer: 0.5 }, "right", 0)).toEqual(
    tentacle(cheering, "right", 0),
  );
});

test("the shoulder leads the tip on both sides and the two sides mirror each other", () => {
  for (const side of ["left", "right"] as const) {
    const start = { ...idle, [side]: 0.05 };
    expect(extension(start, side, 0)).toBeGreaterThan(0);
    expect(extension(start, side, 1)).toBe(0);
  }
  for (const t of [0, 0.12, 0.3, 0.5, 0.74, 0.9, 1]) {
    const left = expression({ ...idle, left: t }, "ready", 0);
    const right = expression({ ...idle, right: t }, "ready", 0);
    expect(left.tilt).toBeCloseTo(-right.tilt);
    expect(left.open).toBeCloseTo(right.open);
  }
});

test("a cheer opens a smile without covering the illustrated wink", () => {
  const cheer = { ...idle, cheer: 0.5 };
  expect(expression(cheer, "ready", 0)).toEqual({ tilt: 0, open: 1 });
  expect(expression(cheer, "merry", 0).open).toBe(0);
  const smile = expression(idle, "cheerful", 0).open;
  expect(smile).toBeGreaterThan(0);
  expect(expression(cheer, "cheerful", 0).open).toBeGreaterThan(smile);
  expect(expression({ ...idle, cheer: 1 }, "cheerful", 0).open).toBe(smile);
});
