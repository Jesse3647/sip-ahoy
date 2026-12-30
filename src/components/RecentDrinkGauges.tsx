import type { Drink, Entry, Traveler } from "../model";
import { recentDrinkActivity } from "../recentDrinks";

const lanes = [
  ["alcoholic", "Alcoholic"],
  ["nonalcoholic", "Nonalcoholic"],
] as const;

export function RecentDrinkGauges({
  crew,
  drinks,
  entries,
  sailingId,
  now,
}: {
  crew: readonly Traveler[];
  drinks: readonly Drink[];
  entries: readonly Entry[];
  sailingId: string;
  now: number;
}) {
  const activity = recentDrinkActivity(entries, drinks, sailingId, now);
  return (
    <section
      className="card recent-drink-gauges"
      aria-labelledby="recent-drink-heading"
      aria-describedby="recent-drink-note"
    >
      <h2 id="recent-drink-heading">Recent drink activity</h2>
      <p className="recent-drink-window">Last 3 hours · Rolling window</p>
      <ul className="recent-drink-crew" role="list">
        {crew.map((sailor) => {
          const drinks = activity.get(sailor.id);
          return (
            <li className="recent-drink-row" key={sailor.id}>
              <h3>{sailor.name}</h3>
              {lanes.map(([kind, label]) => {
                const { count, fill } = drinks?.[kind] ?? { count: 0, fill: 0 };
                return (
                  <div key={kind} className={`recent-drink-lane ${kind}`}>
                    <div className="recent-drink-label">
                      <span>{label}</span> <strong>{count}</strong>
                    </div>
                    <div className="recent-drink-track" aria-hidden="true">
                      <div style={{ width: `${fill * 100}%` }} />
                    </div>
                  </div>
                );
              })}
              {!!drinks?.alcoholic.count && !drinks.nonalcoholic.count && (
                <p className="recent-drink-suggestion">
                  Consider a water break.
                </p>
              )}
            </li>
          );
        })}
      </ul>
      <p className="recent-drink-note" id="recent-drink-note">
        Shows recent logged drinks only, not intoxication, BAC or hydration.
        Water doesn’t cancel alcohol.
      </p>
    </section>
  );
}
