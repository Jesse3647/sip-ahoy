import { useId, useLayoutEffect, useRef, useState } from "react";
import { Check, Clock3, Plus } from "lucide-react";
import { categories, money, type Drink, type Entry } from "./model";
import { drinkPrice, filterDrinks, recentDrinks } from "./catalog";
import { SearchField } from "./components/SearchField";
import { DrinkDescription } from "./components/DrinkDescription";
/** Inputs for DrinkPicker. */
type DrinkPickerProps = {
  /** Resolved ship menu, including local overrides and optional community items. */
  drinks: Drink[];
  /** Sailing-scoped history used for traveler-specific recent drinks. */
  entries: Entry[];
  /** Traveler whose recent selections should be shown. */
  travelerId: string;
  /** Venue used to resolve current price suggestions. */
  venueId: string;
  /** Venue label used to filter community menu evidence. */
  venueName: string;
  /** Explicitly selected item, or null for a fresh empty selection. */
  selected: Drink | null;
  /** Passes the selected catalog item to the log form. */
  onSelect: (d: Drink) => void;
  /** Requests a custom-drink draft using the current search text. */
  onAddCustom: (name: string) => void;
  /** Whether the picker includes menu references from other ships. */
  allShips: boolean;
  /** Updates the parent’s fleetwide-menu toggle. */
  onAllShips: (v: boolean) => void;
  /** Whether this ship has a bundled community-menu profile. */
  hasShipMenu: boolean;
};

/** Shows recents and searchable menu choices; selection always requires an explicit user action. */
export function DrinkPicker({
  drinks,
  entries,
  travelerId,
  venueId,
  venueName,
  selected,
  onSelect,
  onAddCustom,
  allShips,
  onAllShips,
  hasShipMenu,
}: DrinkPickerProps) {
  const selection = useRef<HTMLDivElement>(null);
  const browseButton = useRef<HTMLButtonElement>(null);
  const browser = useRef<HTMLDivElement>(null);
  const browserId = useId();
  const focusSelection = useRef(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [atVenue, setAtVenue] = useState(false);
  const [browsing, setBrowsing] = useState(false);
  const [limit, setLimit] = useState(12);
  const recent = recentDrinks(entries, travelerId, drinks);
  const results = filterDrinks(
    drinks,
    query,
    category,
    atVenue ? venueName : undefined,
  );
  useLayoutEffect(() => {
    if (focusSelection.current) {
      focusSelection.current = false;
      selection.current?.focus({ preventScroll: true });
    }
  });

  function finishBrowsing() {
    // Safari can keep the search input focused when a button is tapped.
    const active = document.activeElement;
    if (active instanceof HTMLInputElement && active.type === "search") {
      active.blur();
    }
    setBrowsing(false);
    setQuery("");
    setCategory("all");
    setLimit(12);
  }

  function pick(d: Drink) {
    onSelect(d);
    focusSelection.current = true;
    finishBrowsing();
  }
  const price = (d: Drink) => {
    const p = drinkPrice(d, venueId);
    return p === null ? "Enter price" : money(p);
  };
  return (
    <section
      className="drink-picker"
      aria-label="Choose a drink"
      data-browsing={browsing || undefined}
      onKeyDown={(event) => {
        if (
          event.target instanceof HTMLInputElement &&
          event.target.type === "search" &&
          event.key === "Enter" &&
          !event.nativeEvent.isComposing
        ) {
          event.preventDefault();
        }
      }}
    >
      {selected && !browsing && (
        <div className="selected-drink" ref={selection} tabIndex={-1}>
          <div>
            <small>SELECTED DRINK</small>
            <strong>{selected.name}</strong>
            <DrinkDescription drink={selected} />
            <span>
              {selected.category} · {price(selected)}
            </span>
          </div>
          <Check size={18} />
        </div>
      )}
      <SearchField
        className="picker-search"
        label="Search drinks"
        placeholder={
          selected && !browsing
            ? "Search to change drink…"
            : "Search drinks, brands, or bars…"
        }
        value={query}
        onFocus={() => setBrowsing(true)}
        onChange={(value) => {
          setQuery(value);
          setLimit(12);
          setBrowsing(true);
          if (browser.current) browser.current.scrollTop = 0;
        }}
      >
        <button
          type="button"
          className="plain"
          ref={browseButton}
          aria-expanded={browsing}
          aria-controls={browsing ? browserId : undefined}
          onClick={() => {
            if (browsing) {
              finishBrowsing();
              browseButton.current?.focus({ preventScroll: true });
            } else {
              setBrowsing(true);
            }
          }}
        >
          {browsing ? "Close" : selected ? "Change" : "Browse"}
        </button>
      </SearchField>
      {!browsing && !selected && recent.length > 0 && (
        <div className="recent-drinks">
          <div className="picker-label">
            <Clock3 size={14} />
            <strong>Recent for this sailor</strong>
          </div>
          <div className="recent-chips">
            {recent.map((e) => {
              const d = drinks.find((d) => d.id === e.drinkId)!;
              return (
                <button
                  type="button"
                  key={d.id}
                  aria-label={`Recent ${d.name}`}
                  aria-pressed={false}
                  onClick={() => pick(d)}
                >
                  <span>{d.name}</span>
                  <small>{price(d)}</small>
                </button>
              );
            })}
          </div>
        </div>
      )}
      {browsing && (
        <div className="drink-browser" id={browserId} ref={browser}>
          <details className="picker-filter-options">
            <summary>Filters</summary>
            <div className="picker-filters">
              <label>
                <span className="sr-only">Drink category</span>
                <select
                  aria-label="Drink category"
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value);
                    setLimit(12);
                  }}
                >
                  <option value="all">All categories</option>
                  {categories.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="picker-checkbox">
                <input
                  type="checkbox"
                  checked={atVenue}
                  onChange={(e) => setAtVenue(e.target.checked)}
                />{" "}
                At this venue
              </label>
            </div>
            <label className="picker-checkbox all-ships">
              <input
                type="checkbox"
                checked={allShips}
                onChange={(e) => onAllShips(e.target.checked)}
              />{" "}
              Include community drinks from other ships
            </label>
          </details>
          <div className="picker-results" aria-label="Drink search results">
            {results.slice(0, limit).map((d) => (
              <button
                type="button"
                key={d.id}
                aria-label={`Select ${d.name}`}
                aria-pressed={selected?.id === d.id}
                onClick={() => pick(d)}
              >
                <span>
                  <strong>{d.name}</strong>
                  <DrinkDescription drink={d} />
                  <small>
                    {d.category}
                    {d.community && !d.community.reportedForShip
                      ? " · Reported on other ships"
                      : ""}
                  </small>
                </span>
                <span>{price(d)}</span>
              </button>
            ))}
            {!results.length && (
              <p className="empty-search">
                No matching drinks. Add yours below.
              </p>
            )}
          </div>
          {results.length > limit && (
            <button
              type="button"
              className="plain show-more"
              onClick={() => setLimit(limit + 12)}
            >
              Show more ({results.length} matches)
            </button>
          )}
          <button
            type="button"
            className="button secondary full"
            onClick={() => {
              onAddCustom(query);
              focusSelection.current = true;
              finishBrowsing();
            }}
          >
            <Plus size={15} />
            {query.trim()
              ? `Add “${query.trim().slice(0, 40)}” as a new drink`
              : "Add a missing drink"}
          </button>
          {!hasShipMenu && (
            <p className="footnote">
              No sourced menu is available for this ship yet. Browse other ships
              or add a drink.
            </p>
          )}
          <p className="footnote picker-source">
            Community menu references; availability and prices vary by sailing.
            Your saved prices take precedence.
          </p>
        </div>
      )}
    </section>
  );
}
