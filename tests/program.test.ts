import { describe, expect, it } from "vitest";
import { scenes } from "../src/scenes";
import {
  activities,
  nextActivity,
  programs,
  type Activity,
} from "../src/scene/program";

describe("cruise activities", () => {
  it("has five venue-specific choices and an occasional visitor on every deck", () => {
    const all = new Set<Activity>();
    for (const { id } of scenes) {
      expect(new Set(programs[id]).size).toBe(5);
      const draws = Array.from(
        { length: 36 },
        (_, i) => nextActivity(id, undefined, (i + 0.5) / 36).activity,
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
          const next = nextActivity(
            id,
            { activity: previous, played: [] },
            draw,
          ).activity;
          expect(next).not.toBe(previous);
          expect([...programs[id], "stowaway"]).toContain(next);
        }
      }
    }
  });
  it("plays the full lineup each round, even with surprise visits", () => {
    for (const { id } of scenes) {
      let cue = nextActivity(id, undefined, 0);
      for (let round = 0; round < 3; round++) {
        const regular = [cue.activity];
        for (let i = 1; i < programs[id].length; i++) {
          cue = nextActivity(id, cue, 0.99);
          expect(cue.activity).toBe("stowaway");
          cue = nextActivity(id, cue, 0.5);
          regular.push(cue.activity);
        }
        expect(new Set(regular)).toEqual(new Set(programs[id]));
        const previous = cue.activity;
        cue = nextActivity(id, cue, 0);
        expect(cue.activity).not.toBe(previous);
      }
    }
  });
});
