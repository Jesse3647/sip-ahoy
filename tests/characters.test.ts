import { describe, expect, it } from "vitest";
import { characterFor, characterIds, sailorMood } from "../src/characters";
import {
  backup,
  dataSchema,
  demoData,
  importBackup,
  type Entry,
} from "../src/model";

describe("sailor characters and live cosmetic reactions", () => {
  const now = Date.parse("2026-11-15T02:00:00Z");
  const data = demoData();
  const sailor = data.travelers[0];
  const entry = (
    hours = 0,
    category: Entry["category"] = "Cocktail",
  ): Entry => ({
    ...data.entries[0],
    travelerId: sailor.id,
    sailingId: sailor.sailingId,
    sailingDate: "2026-11-14",
    category,
    time: new Date(now - hours * 3600000).toISOString(),
  });
  it("stays ready without recent logs for this sailor and sailing", () => {
    expect(sailorMood(sailor, [], now)).toBe("ready");
    expect(
      sailorMood(
        sailor,
        [
          { ...entry(), travelerId: "other" },
          { ...entry(), sailingId: "other" },
          entry(-1),
          entry(6),
        ],
        now,
      ),
    ).toBe("ready");
  });

  it("uses the same normal smile after any recent drink, regardless of count or mix", () => {
    const cocktails = Array.from({ length: 6 }, (_, i) => ({
      ...entry(i / 2),
      id: String(i),
    }));
    for (const drinks of [
      [entry()],
      [entry(0, "Water")],
      ...[3, 6].map((count) => cocktails.slice(0, count)),
      [...cocktails, entry(0, "Water")],
    ]) {
      expect(sailorMood(sailor, drinks, now)).toBe("cheerful");
    }
  });

  it("returns to ready as the cosmetic activity window expires across midnight", () => {
    const drinks = [{ ...entry(), time: "2026-11-14T15:00:01-05:00" }];
    expect(sailorMood(sailor, drinks, now)).toBe("cheerful");
    expect(sailorMood(sailor, drinks, now + 1000)).toBe("ready");
  });

  it("preserves every assignment in version-six backups and accepts earlier journals", () => {
    for (const characterId of characterIds) {
      const data = demoData();
      data.travelers[0].characterId = characterId;
      const text = backup(data);
      expect(JSON.parse(text).version).toBe(6);
      expect(importBackup(text).travelers[0].characterId).toBe(characterId);
    }
    const old = demoData();
    old.travelers.forEach((t) => delete t.characterId);
    for (const version of [1, 2, 3, 4, 5]) {
      const restored = importBackup(
        JSON.stringify({ app: "SipAhoy", version, exportedAt: "", data: old }),
      );
      expect(restored.travelers[0].characterId).toBeUndefined();
      expect(characterFor(restored.travelers[0])).toBe(
        characterFor(old.travelers[0]),
      );
    }
    expect(characterIds).toContain(characterFor(old.travelers[0]));
    expect(old.travelers[0].characterId).toBeUndefined();
  });
  it("rejects unknown character IDs instead of silently losing an assignment", () => {
    const data = demoData();
    const invalid = {
      ...data,
      travelers: data.travelers.map((t) => ({ ...t, characterId: "unknown" })),
    };
    expect(dataSchema.safeParse(invalid).success).toBe(false);
  });
});
