import { expect, test } from "vitest";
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
