import type { Drink, Entry } from "./model";
import { localDate } from "./formatting";

const hourMs = 60 * 60 * 1000;
const minimumScale = 4;
type DrinkKind = "alcoholic" | "nonalcoholic";
type Lane = { units: number; fill: number };
type RunningLane = { endsAt: number; scale: number };
type DrinkCounts = Record<DrinkKind, number>;
export type RecentDrinkActivity = Record<DrinkKind, Lane> & {
  waterBreak: boolean;
  nextExpiry: number;
};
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

function addToLane(lane: RunningLane, time: number, count: number) {
  if (!count) return;
  if (lane.endsAt <= time) lane.scale = minimumScale;
  lane.endsAt = Math.max(lane.endsAt, time) + count * hourMs;
  // Grow the scale only on new activity. It stays fixed as this lane drains.
  lane.scale = Math.max(lane.scale, Math.ceil((lane.endsAt - time) / hourMs));
}

function displayLane(lane: RunningLane, now: number): Lane {
  const units = Math.max(0, lane.endsAt - now) / hourMs;
  return { units, fill: units / lane.scale };
}

/** Replay each sailor’s logs to derive independent activity lanes and a reminder. */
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
  const logsBySailor = new Map<string, Map<number, DrinkCounts>>();
  for (const entry of entries) {
    if (entry.sailingId !== sailingId || !entry.time) continue;
    const timestamp = Date.parse(entry.time);
    if (!Number.isFinite(timestamp) || timestamp > now) continue;
    // A catch-up log keeps its Save timestamp, but its serving date is earlier.
    if (entry.sailingDate !== localDate(new Date(timestamp))) continue;

    const { category } = entry;
    const kind = knownNonalcoholicIds.has(entry.drinkId)
      ? "nonalcoholic"
      : category &&
        Object.hasOwn(categoryKinds, category) &&
        categoryKinds[category];
    if (!kind) continue;

    let timeline = logsBySailor.get(entry.travelerId);
    if (!timeline) {
      timeline = new Map();
      logsBySailor.set(entry.travelerId, timeline);
    }
    const counts = timeline.get(timestamp) ?? { alcoholic: 0, nonalcoholic: 0 };
    counts[kind]++;
    timeline.set(timestamp, counts);
  }

  const bySailor = new Map<string, RecentDrinkActivity>();
  for (const [sailor, timeline] of logsBySailor) {
    const red = { endsAt: -Infinity, scale: minimumScale };
    const blue = { endsAt: -Infinity, scale: minimumScale };
    let reminderBalance = 0;
    for (const [time, counts] of [...timeline].sort(([a], [b]) => a - b)) {
      // Blue logs only offset the reminder during the current red episode.
      if (red.endsAt <= time) reminderBalance = 0;
      addToLane(red, time, counts.alcoholic);
      addToLane(blue, time, counts.nonalcoholic);
      if (red.endsAt > time) {
        reminderBalance = Math.max(
          0,
          reminderBalance + counts.alcoholic - counts.nonalcoholic,
        );
      }
    }
    if (red.endsAt <= now && blue.endsAt <= now) continue;
    bySailor.set(sailor, {
      alcoholic: displayLane(red, now),
      nonalcoholic: displayLane(blue, now),
      waterBreak: red.endsAt > now && reminderBalance > 0,
      nextExpiry: Math.min(
        red.endsAt > now ? red.endsAt : Infinity,
        blue.endsAt > now ? blue.endsAt : Infinity,
      ),
    });
  }
  return bySailor;
}
