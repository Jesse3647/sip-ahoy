import type { Drink, Entry } from "./model";
import { localDate } from "./formatting";

export const recentDrinkWindowMs = 3 * 60 * 60 * 1000;
const displayCap = 4;
type DrinkKind = "alcoholic" | "nonalcoholic";
type Lane = { count: number; fill: number };
export type RecentDrinkActivity = Record<DrinkKind, Lane>;
type RecentEntry = Pick<
  Entry,
  "sailingId" | "travelerId" | "drinkId" | "sailingDate"
> &
  Partial<Pick<Entry, "category" | "time">>;

const categoryKinds: Record<Entry["category"], DrinkKind | undefined> = {
  Cocktail: "alcoholic",
  Beer: "alcoholic",
  Wine: "alcoholic",
  Spirit: "alcoholic",
  Coffee: "nonalcoholic",
  "Soft drink": "nonalcoholic",
  Water: "nonalcoholic",
  Mocktail: "nonalcoholic",
  Tea: "nonalcoholic",
  Juice: "nonalcoholic",
  Smoothie: "nonalcoholic",
  Other: undefined,
};

// These bundled identities have explicit zero-proof/nonalcoholic observations
// in the catalog but also appear under Beer or Cocktail on some source menus.
const knownNonalcoholicKeys = new Set([
  "blue moon non alcoholic belgian white",
  "heineken 0 0",
  "heineken 0 0 non alc",
  "heineken 0 0 non alcoholic",
  "sam adams non alcoholic just the haze ipa",
  "blueberry nojito",
]);

/** Aggregate recent log counts and independent visual fills for one sailing. */
export function recentDrinkActivity(
  entries: readonly RecentEntry[],
  drinks: readonly Drink[],
  sailingId: string,
  now: number,
) {
  const knownNonalcoholicIds = new Set(
    drinks
      .filter((drink) => knownNonalcoholicKeys.has(drink.community?.key ?? ""))
      .map((drink) => drink.id),
  );
  const bySailor = new Map<string, RecentDrinkActivity>();
  for (const entry of entries) {
    if (entry.sailingId !== sailingId || !entry.time) continue;
    const timestamp = Date.parse(entry.time);
    const age = now - timestamp;
    if (!Number.isFinite(age) || age < 0 || age >= recentDrinkWindowMs)
      continue;
    // A catch-up log keeps its Save timestamp, but its serving date is earlier.
    if (entry.sailingDate !== localDate(new Date(timestamp))) continue;

    const { category } = entry;
    const kind = knownNonalcoholicIds.has(entry.drinkId)
      ? "nonalcoholic"
      : category &&
        Object.hasOwn(categoryKinds, category) &&
        categoryKinds[category];
    if (!kind) continue;

    let activity = bySailor.get(entry.travelerId);
    if (!activity) {
      activity = {
        alcoholic: { count: 0, fill: 0 },
        nonalcoholic: { count: 0, fill: 0 },
      };
      bySailor.set(entry.travelerId, activity);
    }
    const lane = activity[kind];
    lane.count++;
    lane.fill = Math.min(
      1,
      lane.fill + (1 - age / recentDrinkWindowMs) / displayCap,
    );
  }
  return bySailor;
}

export function needsWaterBreak(activity?: RecentDrinkActivity) {
  return !!activity?.alcoholic.count && !activity.nonalcoholic.count;
}
