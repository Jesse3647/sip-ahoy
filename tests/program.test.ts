import { describe, expect, it } from "vitest";
import { scenes } from "../src/scenes";
import {
  activities,
  nextActivity,
  programs,
  type Activity,
} from "../src/scene/program";

describe("cruise activities", () => {
  it("has three venue-specific choices and an occasional visitor on every deck", () => {
    const all = new Set<Activity>();
    for (const { id } of scenes) {
      const draws = Array.from({ length: 36 }, (_, i) =>
        nextActivity(id, undefined, (i + 0.5) / 36),
      );
      expect(draws.filter((item) => item === "stowaway")).toHaveLength(3);
      expect(new Set(draws)).toEqual(new Set([...programs[id], "stowaway"]));
      draws.forEach((item) => all.add(item));
    }
    expect(all).toEqual(new Set(Object.keys(activities)));
  });
  it("never repeats an act, even when the visitor is on stage", () => {
    for (const { id } of scenes) {
      for (const previous of [...programs[id], "stowaway"] as const) {
        for (const draw of [0, 0.4, 0.5, 0.8, 11 / 12, 0.9999999]) {
          const next = nextActivity(id, previous, draw);
          expect(next).not.toBe(previous);
          expect([...programs[id], "stowaway"]).toContain(next);
        }
      }
    }
  });
});
