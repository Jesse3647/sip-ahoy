import { describe, expect, it } from "vitest";
import type { Drink, Entry } from "../src/model";
import { localDate } from "../src/formatting";
import { recentDrinkActivity } from "../src/recentDrinks";

const now = Date.parse("2027-01-04T18:00:00Z");
const hour = 60 * 60 * 1000;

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
  const alex = (entries: ReturnType<typeof log>[], at = now) =>
    recentDrinkActivity(entries, [], "trip", at).get("alex");

  it("drains a single drink from one unit to half at 30 minutes and zero at one hour", () => {
    const cocktail = log("Cocktail");
    expect(alex([])).toBeUndefined();
    expect(alex([cocktail])?.alcoholic).toEqual({ units: 1, fill: 0.25 });
    expect(alex([cocktail], now + hour / 2)?.alcoholic).toEqual({
      units: 0.5,
      fill: 0.125,
    });
    expect(alex([cocktail], now + hour / 2)?.nextExpiry).toBe(now + hour);
    expect(alex([cocktail], now + hour)).toBeUndefined();
  });

  it("accumulates staggered logs, drains the lanes independently, and carries across midnight", () => {
    const midnight = new Date(2027, 0, 5).getTime();
    const cocktails = [
      log("Cocktail", now - (midnight - hour / 2)),
      log("Wine", now - midnight),
    ];
    const water = log("Water", now - midnight);
    const later = midnight + hour / 4;
    expect(alex(cocktails, later)?.alcoholic.units).toBe(1.25);
    expect(alex([water, ...cocktails], later)).toMatchObject({
      alcoholic: { units: 1.25 },
      nonalcoholic: { units: 0.75 },
      waterBreak: false,
    });
    expect(alex([water, ...cocktails], midnight + hour)).toMatchObject({
      alcoholic: { units: 0.5 },
      nonalcoholic: { units: 0 },
    });
  });

  it("shows a high total draining above the minimum scale and past three hours", () => {
    const red = Array.from({ length: 15 }, () => log("Wine"));
    const water = log("Water");
    expect(alex([water, ...red])).toMatchObject({
      alcoholic: { units: 15, fill: 1 },
      waterBreak: true,
    });
    expect(alex([...red, water], now + hour / 2)).toMatchObject({
      alcoholic: { units: 14.5, fill: 14.5 / 15 },
      nonalcoholic: { units: 0.5 },
      waterBreak: true,
    });
    expect(alex([...red, water], now + 4 * hour)).toMatchObject({
      alcoholic: { units: 11, fill: 11 / 15 },
      nonalcoholic: { units: 0 },
      waterBreak: true,
    });
    expect(alex([...red, water], now + 15 * hour)).toBeUndefined();
  });

  it.each([
    [1, 0, false],
    [2, 0, false],
    [3, 0, true],
    [2, 1, false],
    [3, 1, true],
    [4, 2, false],
    [5, 2, true],
    [15, 1, true],
  ])(
    "uses the strict episode threshold for %i alcoholic and %i nonalcoholic logs",
    (a, n, show) => {
      const reds = Array.from({ length: a }, () => log("Beer"));
      const blues = Array.from({ length: n }, () => log("Water"));
      expect(alex([...reds, ...blues])).toMatchObject({
        alcoholic: { units: a },
        nonalcoholic: { units: n },
        waterBreak: show,
      });
    },
  );

  it("clears at the threshold or on red expiry and starts a fresh balance for the next episode", () => {
    const drinks = Array.from({ length: 3 }, () => log("Cocktail"));
    const water = log("Water", -hour / 4);
    const coffee = log("Coffee", -hour / 2);
    const at = now + hour / 2;
    expect(alex([...drinks, water], at)?.waterBreak).toBe(true);
    const balanced = alex([coffee, ...drinks, water], at);
    expect(balanced?.waterBreak).toBe(false);
    expect(balanced?.alcoholic).toEqual(alex(drinks, at)?.alcoholic);

    const nearEnd = log("Water", -2.75 * hour);
    expect(alex([...drinks, nearEnd], now + 3 * hour - 1)?.waterBreak).toBe(
      true,
    );
    expect(alex([...drinks, nearEnd], now + 3 * hour)?.waterBreak).toBe(false);
    const next = Array.from({ length: 3 }, () => log("Beer", -3 * hour));
    expect(
      alex([...drinks, water, coffee, nearEnd, ...next], now + 3 * hour),
    ).toMatchObject({ alcoholic: { units: 3 }, waterBreak: true });
  });

  it("recomputes the same activity on reopen and reflects edits and deletion", () => {
    const logs = [log("Beer"), log("Wine"), log("Cocktail"), log("Water")];
    const at = now + hour / 2;
    expect(alex(JSON.parse(JSON.stringify(logs)), at)).toEqual(alex(logs, at));
    expect(alex(logs, at)).toMatchObject({
      alcoholic: { units: 2.5 },
      waterBreak: true,
    });
    expect(alex(logs.slice(1), at)).toMatchObject({
      alcoholic: { units: 1.5 },
      waterBreak: false,
    });
    const moved = { ...logs[0], travelerId: "sam" };
    expect(alex([moved, ...logs.slice(1)], at)).toEqual(
      alex(logs.slice(1), at),
    );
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
    expect(activity.get("sam")?.alcoholic.units).toBe(1);
    expect(activity.get("alex")).toMatchObject({
      alcoholic: { units: 0, fill: 0 },
      nonalcoholic: { units: 1, fill: 0.25 },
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
    expect(activity.get("alex")).toMatchObject({
      alcoholic: { units: 1, fill: 0.25 },
      nonalcoholic: { units: 1, fill: 0.25 },
    });
  });
});
