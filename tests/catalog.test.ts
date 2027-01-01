import { describe, it, expect } from "vitest";
import {
  catalogForShip,
  catalogDrinkCount,
  drinkPrice,
  filterDrinks,
  normalizeDrinkName,
  recentDrinks,
} from "../src/catalog";
import {
  dataSchema,
  demoData,
  importBackup,
  backup,
  type Drink,
} from "../src/model";
import data from "../src/data/community-catalog.json";
import { royalCaribbeanShips } from "../src/ships";
describe("community catalog and fast selection", () => {
  it("provides broad named coverage with real source links and valid references for each supported ship", () => {
    expect(catalogDrinkCount).toBeGreaterThan(650);
    expect(Object.keys(data.shipProfiles)).toHaveLength(30);
    for (const ship of Object.keys(data.shipProfiles)) {
      const d = demoData(),
        s = d.sailings[0];
      s.ship = ship;
      const c = catalogForShip(ship, s.shipId, [], []);
      d.drinks = c.drinks;
      d.venues = c.venues;
      d.entries = [];
      expect(c.drinks.length).toBeGreaterThan(200);
      expect(new Set(c.drinks.map((x) => x.id)).size).toBe(c.drinks.length);
      expect(dataSchema.safeParse(d).success).toBe(true);
      expect(
        c.drinks
          .filter((x) => x.community)
          .every((x) => x.community!.sourceUrl.startsWith("https://")),
      ).toBe(true);
    }
  });
  it("preserves local edits and stable IDs when browsing or updating the library", () => {
    const d = demoData(),
      s = d.sailings[0],
      first = catalogForShip(s.ship, s.shipId, d.drinks, d.venues),
      chosen = first.drinks.find((x) => x.community)!;
    const edited: Drink = {
      ...chosen,
      name: "My renamed favorite",
      priceCents: 1999,
      priceSource: "user",
      venuePrices: {},
    };
    const c = catalogForShip(s.ship, s.shipId, [...d.drinks, edited], d.venues);
    expect(c.drinks.find((x) => x.id === edited.id)).toMatchObject(edited);
    expect(
      c.drinks.filter((x) => x.community?.key === edited.community?.key),
    ).toHaveLength(1);
    expect(
      catalogForShip(s.ship, s.shipId, d.drinks, d.venues).drinks.map(
        (x) => x.id,
      ),
    ).toEqual(first.drinks.map((x) => x.id));
  });
  it("does not assign another ship’s menu to a Royal Caribbean ship without a profile", () => {
    const c = catalogForShip("Hero of the Seas", "ship", [], []);
    expect(c.hasShipMenu).toBe(false);
    expect(c.drinks.filter((d) => d.community)).toHaveLength(0);
    const expanded = catalogForShip("Hero of the Seas", "ship", [], [], true);
    expect(expanded.drinks.length).toBeGreaterThan(650);
    expect(expanded.venues.map((v) => v.name)).toEqual([
      "Perfect Day at CocoCay",
      "Royal Beach Club Paradise Island (Nassau)",
      "Minibar",
      "Retail purchase",
      "Other",
    ]);
    expect(
      expanded.drinks
        .filter((d) => d.community)
        .every((d) => d.community!.reportedForShip === false),
    ).toBe(true);
    expect(
      expanded.drinks
        .filter((d) => d.community)
        .every((d) => d.community!.sourceUrl.startsWith("https://")),
    ).toBe(true);
  });
  it("offers bottled drink reference estimates across Royal Caribbean ships and venues", () => {
    for (const ship of [
      "Wonder of the Seas",
      "Radiance of the Seas",
      "Hero of the Seas",
    ]) {
      const { drinks } = catalogForShip(ship, "ship", [], []);
      for (const venue of [
        "Bionic Bar",
        "Perfect Day at CocoCay",
        "Royal Beach Club Paradise Island (Nassau)",
      ]) {
        expect(
          filterDrinks(drinks, "water", "Water", venue).map((d) => d.name),
        ).toContain("Bottled water");
        expect(
          filterDrinks(drinks, "bottled water", "Water", venue).map(
            (d) => d.name,
          ),
        ).toEqual(["Bottled water", "Bottled sparkling water"]);
        for (const [query, category, priceCents] of [
          ["500 ml bottled still water", "Water", 350],
          ["bottled powerade", "Soft drink", 450],
        ] as const) {
          const results = filterDrinks(drinks, query, category, venue);
          expect(results).toHaveLength(1);
          expect(results[0]).toMatchObject({
            priceCents,
            eligible: true,
            priceSource: "estimate",
          });
          expect(results[0].community).toBeUndefined();
        }
        expect(
          filterDrinks(drinks, "juice bottle", "Juice", venue)[0],
        ).toMatchObject({
          priceCents: null,
          eligible: false,
        });
      }
    }
  });

  it("upgrades the old generic ID only, keeping explicit menu overrides and observed prices", () => {
    const ship = "Wonder of the Seas";
    const bundled = catalogForShip(ship, "ship", [], []).drinks;
    const water = bundled.find((drink) => drink.name === "Bottled water")!;
    const powerade = bundled.find((drink) => drink.name === "Powerade")!;
    const legacy = {
      ...water,
      aliases: ["Water bottle"],
      priceCents: null,
      priceSource: undefined,
      eligible: false,
    };
    const edited = {
      ...powerade,
      priceCents: null,
      priceSource: "user" as const,
      eligible: false,
      venuePrices: { bar: 500 },
    };
    const observed = bundled.find(
      (drink) => drink.name === "Cocolove Coconut Water",
    )!;
    const reopened = catalogForShip(
      ship,
      "ship",
      [legacy, edited, observed],
      [],
    ).drinks;
    expect(
      filterDrinks(reopened, "500 ml bottled still water", "Water"),
    ).toEqual([
      expect.objectContaining({
        id: water.id,
        priceCents: 350,
        eligible: true,
        priceSource: "estimate",
      }),
    ]);
    expect(filterDrinks(reopened, "Powerade", "Soft drink")).toEqual([edited]);
    expect(legacy).toMatchObject({ priceCents: null, eligible: false });
    expect(
      drinkPrice(
        reopened.find((drink) => drink.id === observed.id)!,
        "bar",
      ),
    ).toBe(495);
  });

  it("corrects legacy Powerade eligibility independently of menu pricing", () => {
    const ship = "Wonder of the Seas";
    const shipId = "legacy-ship";
    const legacy: Drink = {
      id: "log-legacy-ship-xzb7n-1im5irm",
      shipId,
      name: "Bottled Powerade",
      category: "Soft drink",
      aliases: ["Powerade", "Sports drink"],
      description:
        "Generic option. Confirm local availability, price and coverage.",
      priceCents: 450,
      priceSource: "user",
      venuePrices: { bar: 525 },
      eligible: false,
    };
    const resolve = (drink: Drink) =>
      filterDrinks(
        catalogForShip(ship, shipId, [drink], []).drinks,
        "Powerade",
      );
    expect(resolve(legacy)).toEqual([
      expect.objectContaining({
        id: legacy.id,
        eligible: true,
        priceCents: 450,
        priceSource: "user",
        venuePrices: { bar: 525 },
      }),
    ]);
    expect(legacy.eligible).toBe(false);
    expect(resolve({ ...legacy, eligibilitySource: "user" })[0].eligible).toBe(
      false,
    );
  });

  it("reuses saved bottled options and aliases without overriding a local price", () => {
    const options = catalogForShip("Wonder of the Seas", "ship", [], []).drinks;
    const bottled = options.find((drink) => drink.name === "Bottled water")!;
    const powerade = options.find((drink) => drink.name === "Powerade")!;
    const edited = {
      ...bottled,
      id: "local-water",
      name: "Water bottle",
      priceCents: 350,
      eligible: true,
      venuePrices: { bar: 300 },
    };
    const renamed = { ...powerade, name: "My sports drink" };
    const reopened = catalogForShip(
      "Wonder of the Seas",
      "ship",
      [edited, renamed],
      [],
      true,
    ).drinks;
    expect(filterDrinks(reopened, "bottled still water", "Water")).toEqual([
      expect.objectContaining({
        id: edited.id,
        priceCents: 350,
        eligible: true,
      }),
    ]);
    expect(
      drinkPrice(
        reopened.find((drink) => drink.id === edited.id)!,
        "bar",
      ),
    ).toBe(300);
    expect(reopened.filter((drink) => drink.id === powerade.id)).toEqual([
      renamed,
    ]);
    expect(filterDrinks(reopened, "Powerade", "Soft drink")).toHaveLength(1);
  });
  it("searches without accent or punctuation sensitivity and filters by category/venue", () => {
    const d = demoData(),
      s = d.sailings[0],
      c = catalogForShip(s.ship, s.shipId, d.drinks, d.venues);
    expect(normalizeDrinkName("Piña Colada®")).toBe("pina colada");
    expect(
      filterDrinks(c.drinks, "PINA colada").some(
        (d) => d.name === "Piña Colada",
      ),
    ).toBe(true);
    expect(
      filterDrinks(c.drinks, "", "Spirit").every(
        (d) => d.category === "Spirit",
      ),
    ).toBe(true);
    expect(filterDrinks(c.drinks, "Schooner").length).toBeGreaterThan(10);
  });
  it("prefers venue prices and leaves missing prices unknown", () => {
    const d = demoData().drinks[0];
    expect(drinkPrice({ ...d, priceCents: null }, "none")).toBeNull();
    expect(drinkPrice({ ...d, venuePrices: { bar: 1777 } }, "bar")).toBe(1777);
  });
  it("ranks deduplicated recent choices by creation time, scoped to the selected traveler", () => {
    const d = demoData(),
      t = d.travelers[0],
      a = d.entries.find((e) => e.travelerId === t.id)!;
    const newer = {
      ...a,
      id: "new",
      time: "2000-01-01T12:00:00.000Z",
      createdAt: "2001-01-01T12:00:00.000Z",
    };
    const recent = recentDrinks([...d.entries, newer], t.id, d.drinks, 6);
    expect(recent[0].id).toBe("new");
    expect(recent.every((e) => e.travelerId === t.id)).toBe(true);
    expect(new Set(recent.map((e) => e.drinkId)).size).toBe(recent.length);
  });
  it("keeps community provenance and new categories through backup restore", () => {
    const d = demoData(),
      s = d.sailings[0],
      c = catalogForShip(s.ship, s.shipId, [], []);
    d.entries = [];
    d.drinks = c.drinks;
    d.venues = c.venues;
    expect(importBackup(backup(d))).toEqual(d);
  });
});

describe("Royal Caribbean shore destinations", () => {
  const cocoCay = "Perfect Day at CocoCay";
  const beachClub = "Royal Beach Club Paradise Island (Nassau)";

  it.each(royalCaribbeanShips)("adds each destination once on %s", (ship) => {
    const shipId = "sailing-ship";
    const { venues } = catalogForShip(ship, shipId, [], []);
    for (const name of [cocoCay, beachClub]) {
      const matches = venues.filter((venue) => venue.name === name);
      expect(matches).toEqual([{ id: expect.any(String), name, shipId }]);
    }
  });

  it("excludes the destinations on another cruise line even with fleetwide browsing", () => {
    const { venues } = catalogForShip(
      "Celebrity Beyond",
      "celebrity",
      [],
      [],
      true,
    );
    expect(venues.map((v) => v.name)).toEqual(["Other"]);
  });

  it("retains saved venue IDs and history and reuses generated IDs", () => {
    const journal = demoData();
    const sailing = journal.sailings[0];
    const saved = {
      id: "saved-cococay",
      name: cocoCay.toUpperCase(),
      shipId: sailing.shipId,
    };
    journal.venues.push(saved);
    Object.assign(journal.entries[0], {
      venueId: saved.id,
      venueName: saved.name,
    });
    const { venues } = catalogForShip(
      sailing.ship,
      sailing.shipId,
      journal.drinks,
      journal.venues,
    );
    expect(
      venues.filter(
        (v) => normalizeDrinkName(v.name) === normalizeDrinkName(cocoCay),
      ),
    ).toEqual([saved]);
    const beachClubVenue = venues.find((v) => v.name === beachClub);
    expect(beachClubVenue).toBeDefined();
    const reopened = catalogForShip(
      sailing.ship,
      sailing.shipId,
      journal.drinks,
      journal.venues,
      true,
    );
    expect(reopened.venues.find((v) => v.name === beachClub)).toEqual(
      beachClubVenue,
    );
    expect(venues.slice(0, journal.venues.length)).toEqual(journal.venues);
    expect(importBackup(backup(journal)).entries[0]).toEqual(
      journal.entries[0],
    );
  });
});

describe("ship venue coverage independent of drink menus", () => {
  it("adds verified Wonder venues without adding them to unrelated ships", () => {
    const wonder = catalogForShip("Wonder of the Seas", "wonder", [], []);
    expect(wonder.venues.filter((v) => v.name === "Bionic Bar")).toHaveLength(
      1,
    );
    expect(wonder.venues.some((v) => v.name === "Solarium Bar")).toBe(true);
    const adventure = catalogForShip(
      "Adventure of the Seas",
      "adventure",
      [],
      [],
      true,
    );
    expect(adventure.venues.some((v) => v.name === "Bionic Bar")).toBe(false);
    expect(adventure.venues.every((v) => v.shipId === "adventure")).toBe(true);
  });
  it("reuses a saved venue ID and preserves custom locations when filling source gaps", () => {
    const saved = { id: "saved-bionic", shipId: "wonder", name: "Bionic Bar" },
      custom = { id: "custom", shipId: "wonder", name: "My location" };
    const c = catalogForShip(
      "Wonder of the Seas",
      "wonder",
      [],
      [saved, custom],
    );
    expect(c.venues.filter((v) => v.name === "Bionic Bar")).toEqual([saved]);
    expect(c.venues).toContainEqual(custom);
    expect(c.venues.find((v) => v.name === "Other")).toBeDefined();
  });
});
