import { useState } from "react";
import { Check } from "lucide-react";
import {
  categories,
  uid,
  parseMoney,
  money,
  isSailingDate,
  type Data,
  type Drink,
  type Entry,
  type Sailing,
  type Traveler,
} from "../model";
import {
  bottledDrinkReference,
  compareRecency,
  destinationForVenue,
  drinkPrice,
  drinkIdentity,
  isSeparatePurchaseVenue,
  royalBeachClub,
} from "../catalog";
import { DrinkPicker } from "../DrinkPicker";
import { dateLabel, localDate } from "../formatting";
import { Field } from "../components/ui";

/** Inputs for LogForm. */
type LogFormProps = {
  /** Active trip, including its ship namespace and valid dates. */
  sailing: Sailing;
  /** Travelers belonging to the active sailing. */
  crew: Traveler[];
  /** Resolved ship menu, including local overrides and optional community items. */
  drinks: Drink[];
  /** Venues scoped to the active ship catalog. */
  venues: Data["venues"];
  /** Existing log to edit; preserves identity, timestamp, and historical snapshots. */
  entry?: Entry;
  /** Disables submission while the parent persists changes. */
  busy: boolean;
  /** Active-sailing logs used only for recent traveler/venue context and shortcuts. */
  history: Entry[];
  /** Whether drinks reported on other ships may appear in the picker. */
  allShips: boolean;
  /** Updates fleetwide browsing in the parent without changing the sailing ship. */
  onAllShips: (v: boolean) => void;
  /** Whether the bundled catalog has a source profile for this ship. */
  hasShipMenu: boolean;
  /** Receives the form result; the parent validates the journal, persists it, and closes the dialog. */
  onSave: (e: Entry, drink: Drink) => Promise<void>;
};

function moneyWhileEditing(text: string) {
  try {
    return parseMoney(text);
  } catch {
    return null;
  }
}

/** Handles new servings and edits while preserving historical timestamps and values. */
export function LogForm({
  sailing,
  crew,
  drinks,
  venues,
  entry,
  busy,
  history,
  allShips,
  onAllShips,
  hasShipMenu,
  onSave,
}: LogFormProps) {
  const latest = [...history].sort(compareRecency)[0];
  // A fresh log reuses person/venue context and starts with no drink selected.
  const context = entry ?? latest;
  const [drinkId, setDrinkId] = useState(entry?.drinkId ?? "");
  const [travelerId, setTravelerId] = useState(
    context?.travelerId ?? crew[0]?.id ?? "",
  );
  const [venueId, setVenueId] = useState(
    context?.venueId ?? venues[0]?.id ?? "",
  );
  const [priceText, setPrice] = useState(
    entry ? (entry.priceCents / 100).toFixed(2) : "",
  );
  const [hasManualPrice, setManualPrice] = useState(!!entry);
  const [coverageText, setCoverage] = useState(
    entry ? (entry.coveredCents / 100).toFixed(2) : "",
  );
  const [hasManualCoverage, setManual] = useState(!!entry);
  const [errorMessage, setErr] = useState("");
  const [custom, setCustom] = useState<Drink | null>(null);
  const [chosenDrink, setChosenDrink] = useState<Drink | null>(
    entry ? (drinks.find((d) => d.id === entry.drinkId) ?? null) : null,
  );
  const drink = custom ?? drinks.find((d) => d.id === drinkId) ?? chosenDrink;
  const traveler = crew.find((t) => t.id === travelerId)!;
  const venue = venues.find((v) => v.id === venueId);
  const atRoyalBeachClub =
    destinationForVenue(sailing.ship, venue?.name ?? "") === royalBeachClub;
  const reference = drink && bottledDrinkReference(sailing.ship, drink);
  const packageType = traveler?.royalCaribbeanPackage;
  const destinationVenues = venues.filter((v) =>
    destinationForVenue(sailing.ship, v.name),
  );

  function coverageExclusion() {
    if (!drink) return;
    if (atRoyalBeachClub)
      return "Royal Beach Club drinks are handled by the separate day pass. Enter any covered value for this drink.";
    if (isSeparatePurchaseVenue(sailing.ship, venue?.name ?? ""))
      return "Separately charged purchases default to $0 covered. Adjust if needed.";
    if (!traveler?.hasPackage) return "This sailor has no drink package.";
    if (reference && packageType === "classic-soda")
      return "Classic Soda covers fountain and Freestyle soda. This bottled drink defaults to $0 covered.";
    if (
      reference &&
      packageType === "refreshment" &&
      !reference.refreshmentEligible
    )
      return "Powerade coverage is unconfirmed for Refreshment. Enter the covered amount if your sailing includes it.";
    if (reference && packageType === "other")
      return "Enter any covered value for this drink under your package.";
    if (!drink.eligible)
      return "This drink is marked ineligible for package coverage in the ship menu. Adjust coverage if needed.";
  }
  const exclusion = coverageExclusion();
  const draftPrice = moneyWhileEditing(priceText);
  const proposedCoverageCents =
    drink && !exclusion
      ? Math.min(draftPrice ?? 0, traveler?.limitCents ?? Infinity)
      : 0;
  const showCoverageSuggestion =
    drink &&
    hasManualCoverage &&
    draftPrice !== null &&
    moneyWhileEditing(coverageText) !== proposedCoverageCents;
  const today = localDate();
  const defaultDate =
    entry?.sailingDate ??
    (today < sailing.start
      ? sailing.start
      : today > sailing.end
        ? sailing.end
        : today);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        try {
          if (!drink) throw new Error("Select a drink before saving.");
          if (!drink.name.trim()) throw new Error("Enter a drink name.");
          if (
            custom &&
            drinks.some(
              (d) =>
                drinkIdentity(d.name, d.category) ===
                drinkIdentity(custom.name, custom.category),
            )
          )
            throw new Error(
              "This drink is already in your menu. Search and select the existing drink.",
            );
          const priceCents = parseMoney(priceText);
          const coveredCents = hasManualCoverage
            ? parseMoney(coverageText)
            : proposedCoverageCents;
          if (coveredCents > priceCents)
            throw new Error("Covered value cannot exceed the menu price.");
          const selectedDate = String(formData.get("date"));
          if (!isSailingDate(sailing, selectedDate))
            throw new Error("Choose a date within this sailing.");
          // Capture Save time, not form-open time. Editing keeps the original serving timestamp.
          const recordedAt = new Date().toISOString();
          setErr("");
          await onSave(
            {
              id: entry?.id ?? uid(),
              sailingId: sailing.id,
              travelerId,
              drinkId: drink.id,
              venueId,
              venueName: venue!.name,
              name:
                entry && entry.drinkId === drinkId ? entry.name : drink.name,
              category:
                entry && entry.drinkId === drinkId
                  ? entry.category
                  : drink.category,
              sailingDate: selectedDate,
              time: entry?.time ?? recordedAt,
              createdAt: entry ? entry.createdAt : recordedAt,
              priceCents,
              coveredCents,
              notes: String(formData.get("notes") ?? "").trim(),
            },
            custom ? { ...custom, priceCents, priceSource: "user" } : drink,
          );
        } catch (e) {
          setErr((e as Error).message);
        }
      }}
    >
      {errorMessage && (
        <p className="form-error" role="alert">
          {errorMessage}
        </p>
      )}
      <div className="log-fields">
        <DrinkPicker
          drinks={drinks}
          entries={history}
          travelerId={travelerId}
          venueId={venueId}
          venueName={venue?.name ?? ""}
          selected={drink}
          allShips={allShips}
          onAllShips={onAllShips}
          hasShipMenu={hasShipMenu}
          onSelect={(d) => {
            setCustom(null);
            setChosenDrink(d);
            setDrinkId(d.id);
            if (d.id === drink?.id) return;
            const p = drinkPrice(d, venueId);
            setPrice(p === null ? "" : (p / 100).toFixed(2));
            setManualPrice(false);
            setManual(false);
          }}
          onAddCustom={(name) => {
            setCustom({
              id: uid(),
              shipId: sailing.shipId,
              name: name.slice(0, 100),
              category: "Other",
              priceCents: null,
              eligible: true,
              venuePrices: {},
              priceSource: "user",
            });
            setPrice("");
            setManualPrice(false);
            setManual(false);
          }}
        />
        <div className="log-details">
          <div className="form-grid">
            <Field label="For whom?">
              <select
                value={travelerId}
                onChange={(e) => setTravelerId(e.target.value)}
              >
                {crew.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Where?">
              <select
                value={venueId}
                onChange={(e) => {
                  setVenueId(e.target.value);
                  if (!hasManualPrice && drink) {
                    const p = drinkPrice(drink, e.target.value);
                    setPrice(p === null ? "" : (p / 100).toFixed(2));
                  }
                }}
              >
                {venues
                  .filter((v) => !destinationVenues.includes(v))
                  .map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))}
                {destinationVenues.length > 0 && (
                  <optgroup label="Shore destinations">
                    {destinationVenues.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </Field>
          </div>
          {custom && (
            <div className="custom-drink">
              <Field label="New drink name">
                <input
                  required
                  maxLength={100}
                  value={custom.name}
                  onChange={(e) =>
                    setCustom({ ...custom, name: e.target.value })
                  }
                />
              </Field>
              <Field label="New drink category">
                <select
                  value={custom.category}
                  onChange={(e) =>
                    setCustom({
                      ...custom,
                      category: e.target.value as Drink["category"],
                    })
                  }
                >
                  {categories.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </Field>
              <p className="footnote">
                Saved to this ship’s menu when you log the drink.
              </p>
            </div>
          )}
          {drink?.community && (
            <p className="footnote selected-source">
              {drink.priceSource === "user"
                ? "Your edited price."
                : "Community reference price."}{" "}
              Retrieved {dateLabel(drink.community.retrievedAt)}.{" "}
              <a
                href={drink.community.sourceUrl}
                target="_blank"
                rel="noreferrer"
              >
                View menu source
              </a>
              {!drink.community.reportedForShip
                ? " · Not confirmed for this ship."
                : ""}
            </p>
          )}
          {drink?.priceSource === "estimate" && reference && (
            <p className="footnote selected-source">
              Confirm price and availability for your sailing.{" "}
              <a href={reference.sourceUrl} target="_blank" rel="noreferrer">
                View price reference
              </a>
            </p>
          )}
          <div className="form-grid log-price-date">
            <Field label="Menu price · USD">
              <input
                inputMode="decimal"
                value={priceText}
                onChange={(e) => {
                  setPrice(e.target.value);
                  setManualPrice(true);
                }}
                required
              />
            </Field>
            <Field label="Date">
              <input
                name="date"
                type="date"
                required
                min={sailing.start}
                max={sailing.end}
                defaultValue={defaultDate}
              />
            </Field>
          </div>
          <p className="footnote">
            Time is recorded automatically when you save. Change the date for an
            earlier day.
          </p>
          <details className="log-extras" open={!!entry}>
            <summary>Coverage & notes (optional)</summary>
            <Field label="Covered by package · USD">
              <input
                inputMode="decimal"
                value={
                  hasManualCoverage
                    ? coverageText
                    : (proposedCoverageCents / 100).toFixed(2)
                }
                onChange={(e) => {
                  setManual(true);
                  setCoverage(e.target.value);
                }}
                required
              />
            </Field>
            {showCoverageSuggestion && (
              <button
                type="button"
                className="button secondary"
                onClick={() => setManual(false)}
              >
                Use suggested coverage ({money(proposedCoverageCents)})
              </button>
            )}
            <p className="footnote">
              {exclusion ??
                (reference && !packageType
                  ? "Confirm this drink is included in your package, or set its type in the sailor’s settings."
                  : "Calculated from package eligibility and cap. You can adjust coverage for exclusions.")}
            </p>
            <Field label="Notes (optional)">
              <textarea
                name="notes"
                placeholder="Sunset on the pool deck…"
                rows={2}
                maxLength={500}
                defaultValue={entry?.notes ?? ""}
              />
            </Field>
          </details>
        </div>
      </div>
      <button className="button primary full" disabled={busy || !drink}>
        {busy ? "Saving…" : entry ? "Save changes" : "Save drink"}
        <Check size={17} />
      </button>
    </form>
  );
}
