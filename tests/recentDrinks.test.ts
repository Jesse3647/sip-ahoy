import { describe, expect, it } from "vitest";
import type { Drink, Entry } from "../src/model";
import { localDate } from "../src/formatting";
import { recentDrinkActivity, recentDrinkWindowMs } from "../src/recentDrinks";

const now = Date.parse("2027-01-04T18:00:00Z");
const hour = recentDrinkWindowMs / 3;

function log(
  category: Entry["category"] | undefined,
  age = 0,
  overrides: Partial<Entry> = {},
) {
  return {
    category,
    time: new Date(now - age).toISOString(),
    sailingDate: localDate(new Date(now - age)),
    sailingId: "trip",
    travelerId: "alex",
    drinkId: "drink",
    ...overrides,
  };
}

describe("recent drink activity", () => {
  it("fills both lanes independently using logged time and expires each log at three hours", () => {
    const cocktail = log("Cocktail", hour);
    const water = log("Water");
    const alex = (entries: ReturnType<typeof log>[], at = now) =>
      recentDrinkActivity(entries, [], "trip", at).get("alex");

    expect(alex([])).toBeUndefined();
    const red = alex([cocktail])!.alcoholic;
    expect(red.count).toBe(1);
    expect(red.fill).toBeCloseTo(1 / 6);
    expect(alex([water])).toEqual({
      alcoholic: { count: 0, fill: 0 },
      nonalcoholic: { count: 1, fill: 0.25 },
    });
    expect(alex([water, cocktail])).toEqual({
      alcoholic: red,
      nonalcoholic: { count: 1, fill: 0.25 },
    });
    const later = alex([water, cocktail], now + hour)!;
    expect(later.alcoholic.fill).toBeCloseTo(1 / 12);
    expect(later.nonalcoholic.fill).toBeCloseTo(1 / 6);
    expect(alex([water, cocktail], now + 2 * hour)!.alcoholic).toEqual({
      count: 0,
      fill: 0,
    });
    expect(alex([water, cocktail], now + 3 * hour)).toBeUndefined();
  });

  it("caps each visual fill while retaining real counts", () => {
    const activity = recentDrinkActivity(
      [
        ...Array.from({ length: 6 }, () => log("Wine")),
        ...Array.from({ length: 5 }, () => log("Coffee")),
      ],
      [],
      "trip",
      now,
    );
    expect(activity.get("alex")).toEqual({
      alcoholic: { count: 6, fill: 1 },
      nonalcoholic: { count: 5, fill: 1 },
    });
  });

  it("uses sailing, sailor, and category snapshots and ignores future or unclassified logs", () => {
    const activity = recentDrinkActivity(
      [
        log("Water", -1),
        log("Wine", 0, { time: undefined }),
        log("Beer", 0, { time: "invalid" }),
        log("Other", 0, { name: "Water" }),
        log(undefined),
        log("Wine", 0, { sailingId: "other-trip" }),
        log("Wine", 0, { sailingDate: localDate(new Date(now - 24 * hour)) }),
        log("Wine", 0, { travelerId: "sam" }),
        log("Mocktail", 0, { time: "2027-01-04T13:00:00-05:00" }),
      ],
      [],
      "trip",
      now,
    );
    expect(activity.get("sam")?.alcoholic.count).toBe(1);
    expect(activity.get("alex")).toEqual({
      alcoholic: { count: 0, fill: 0 },
      nonalcoholic: { count: 1, fill: 0.25 },
    });
  });

  it("uses known community identity for zero-proof catalog items filed under Beer", () => {
    const drinks: Drink[] = [
      {
        id: "known",
        shipId: "ship",
        name: "Renamed zero-proof beer",
        category: "Beer",
        priceCents: 700,
        eligible: true,
        venuePrices: {},
        community: {
          key: "heineken 0 0",
          sourceUrl: "https://example.com/menu",
          retrievedAt: "2026-11-14",
          venueNames: [],
          reportedForShip: true,
        },
      },
    ];
    const activity = recentDrinkActivity(
      [
        log("Beer", 0, { drinkId: "known" }),
        log("Beer"),
        log("Other", 0, { name: "Heineken 0.0" }),
      ],
      drinks,
      "trip",
      now,
    );
    expect(activity.get("alex")).toEqual({
      alcoholic: { count: 1, fill: 0.25 },
      nonalcoholic: { count: 1, fill: 0.25 },
    });
  });
});
