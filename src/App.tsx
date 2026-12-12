import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  Anchor,
  ArrowDownToLine,
  ArrowRight,
  BookOpen,
  Check,
  CircleHelp,
  Compass,
  LayoutDashboard,
  Martini,
  Menu,
  Plus,
  Download,
  Ship,
  Trash2,
  Users,
  Wine,
} from "lucide-react";
import { catalogForShip, shipVenueInfo, filterDrinks } from "./catalog";
import { useRegisterSW } from "virtual:pwa-register/react";
import {
  categories,
  days,
  demoData,
  isSailingDate,
  removeSailing,
  removeSailor,
  emptyData,
  money,
  shipCatalog,
  travelerStats,
  uid,
  type Data,
  type Drink,
  type Entry,
  type Sailing,
  type Traveler,
} from "./model";
import { read, write, type Snapshot } from "./storage";
import { SailingPicker } from "./components/SailingPicker";
import { SailingForm } from "./forms/SailingForm";
import { TravelerForm } from "./forms/TravelerForm";
import { LogForm } from "./forms/LogForm";
import { DrinkForm } from "./forms/DrinkForm";
import { BackupForm } from "./forms/BackupForm";
import {
  ModalShell,
  Stat,
  SectionTitle,
  Empty,
  SailingCard,
} from "./components/ui";
import { LogRow, PackageCards } from "./components/JournalSummary";
import { drinkIcon } from "./components/DrinkIcon";
import { dateLabel, localDate } from "./formatting";
import { DrinkDescription } from "./components/DrinkDescription";
import { isIOS, useInstallApp } from "./useInstallApp";
import { LicensesCredits } from "./components/LicensesCredits";
import { InstallGuide } from "./components/InstallGuide";
import { Brand } from "./components/Brand";
import { useIOSKeyboardRecovery } from "./useIOSKeyboardRecovery";
import { useOpeningScene } from "./useOpeningScene";
import { SearchField } from "./components/SearchField";
import { Skipper } from "./components/Skipper";
import { SailingScene } from "./components/SailingScene";
import { SaveCelebration } from "./components/SaveCelebration";
import {
  characterFor,
  characterIds,
  moods,
  sailorReaction,
  reactionWindowMs,
  type CharacterId,
  type CharacterMood,
} from "./characters";
import { CharacterPortrait } from "./components/CharacterPortrait";
/** Available journal views; navigation state is local to this browser session. */
type Page =
  | "Overview"
  | "Drink log"
  | "Drink passport"
  | "Menus & prices"
  | "Sailing & crew";
/** Exactly one parent-owned editor can be open; its optional record determines create versus edit. */
type SailingEditor =
  | { type: "sailing"; sailing: Sailing }
  | { type: "traveler"; traveler?: Traveler }
  | { type: "drink"; drink?: Drink };
type DrinkLogEditor = {
  type: "log";
  sailingId: string;
  entry?: Entry;
  pending?: { entry: Entry; drink: Drink; message: string };
};
type Modal =
  | (SailingEditor & { sailingId: string })
  | DrinkLogEditor
  | { type: "delete-log"; sailingId: string; entry: Entry }
  | { type: "sailing"; sailing?: undefined; sailingId?: undefined }
  | { type: "backup" }
  | { type: "install" }
  | { type: "credits" }
  | null;
const previewPr = import.meta.env.VITE_PREVIEW_PR_NUMBER as string | undefined;
const previewSha = import.meta.env.VITE_PREVIEW_SHA as string | undefined;
const appVersion = import.meta.env.VITE_APP_VERSION as string | undefined;
const outsideSailingDates =
  "This action is unavailable outside the sailing’s scheduled dates.";
const canSetUpCrew = (sailing: Sailing, date: string) => date <= sailing.end;
const icons: Record<Page, typeof Anchor> = {
  Overview: LayoutDashboard,
  "Drink log": Martini,
  "Drink passport": Compass,
  "Menus & prices": BookOpen,
  "Sailing & crew": Users,
};
/** Coordinates journal loading/saving, sailing-scoped views, navigation, and editor lifecycles. */
export default function App() {
  const installation = useInstallApp();
  useIOSKeyboardRecovery();
  const [snapshot, setSnapshot] = useState<Snapshot>({
    revision: 0,
    data: emptyData(),
  });
  const [loaded, setLoaded] = useState(false);
  useLayoutEffect(() => {
    if (loaded) window.dispatchEvent(new Event("sipahoy-ready"));
  }, [loaded]);
  const [fatal, setFatal] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState<Page>("Overview");
  const contentRef = useRef<HTMLDivElement>(null);
  const openingScene = useOpeningScene(page, snapshot.data.activeSailingId);
  const [menuOpen, setMenuOpen] = useState(false);
  const [sailingPickerOpen, setSailingPickerOpen] = useState(false);
  const [modal, setModal] = useState<Modal>(null);
  const [notice, setNotice] = useState("");
  const [celebration, setCelebration] = useState<{
    id: string;
    name: string;
    characterId: CharacterId;
    mood: CharacterMood;
    travelerName: string;
  } | null>(null);
  const dismissCelebration = useCallback(() => setCelebration(null), []);
  const [scenePaused, setScenePaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [selectedSailorId, setSelectedSailorId] = useState<string | null>(null);
  const [reactionNow, setReactionNow] = useState(Date.now);
  useLayoutEffect(() => setReactionNow(Date.now()), [snapshot.data.entries]);
  const today = localDate(new Date(reactionNow));
  useEffect(() => {
    const update = () => setReactionNow(Date.now());
    const now = Date.now();
    const midnight = new Date(now);
    midnight.setHours(24, 0, 0, 0);
    const nextExpiry = snapshot.data.entries.reduce(
      (delay, entry) => {
        const remaining = Date.parse(entry.time) + reactionWindowMs - now;
        return remaining > 0 ? Math.min(delay, remaining) : delay;
      },
      Math.min(60_000, midnight.getTime() - now),
    );
    const timer = window.setTimeout(update, Math.max(1, nextExpiry));
    window.addEventListener("focus", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, [reactionNow, snapshot.data.entries]);
  const [search, setSearch] = useState("");
  const [discovery, setDiscovery] = useState<"All" | "Tried" | "Not tried">(
    "All",
  );
  const [filter, setFilter] = useState("all");
  const [online, setOnline] = useState(navigator.onLine);
  const [offlineState, setOfflineState] = useState<
    "preparing" | "ready" | "unavailable"
  >("preparing");
  useEffect(() => {
    if (!("serviceWorker" in navigator)) {
      setOfflineState("unavailable");
      return;
    }
    const controlled = () =>
      setOfflineState(
        navigator.serviceWorker.controller ? "ready" : "preparing",
      );
    controlled();
    navigator.serviceWorker.addEventListener("controllerchange", controlled);
    return () =>
      navigator.serviceWorker.removeEventListener(
        "controllerchange",
        controlled,
      );
  }, []);
  const [allShips, setAllShips] = useState(false);
  const [menuLimit, setMenuLimit] = useState(36);
  /** Notifies other local tabs to reload; persistence remains in IndexedDB. */
  const channel = useRef<BroadcastChannel | null>(null);
  // A ref blocks duplicate saves immediately, before React renders the busy state.
  const saving = useRef(false);
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    immediate: true,
    onRegisterError() {
      setOfflineState("unavailable");
      setNotice(
        "Offline cache is unavailable. Your journal can still save on this device.",
      );
    },
  });
  // Load once, then keep connection status and other-tab saves reflected in the UI.
  useEffect(() => {
    read()
      .then((v) => {
        setSnapshot(v);
        setLoaded(true);
      })
      .catch((e) => {
        setError(e.message);
        setFatal(true);
        setLoaded(true);
      });
    const updateOnlineStatus = () => setOnline(navigator.onLine);
    window.addEventListener("online", updateOnlineStatus);
    window.addEventListener("offline", updateOnlineStatus);
    channel.current = new BroadcastChannel("sipahoy");
    channel.current.onmessage = () => {
      if (!saving.current)
        read()
          .then(setSnapshot)
          .catch((e) => setError(e.message));
    };
    return () => {
      window.removeEventListener("online", updateOnlineStatus);
      window.removeEventListener("offline", updateOnlineStatus);
      channel.current?.close();
    };
  }, []);
  // Reset before the new page can receive input, so a delayed effect cannot erase its first search.
  useLayoutEffect(() => {
    setDiscovery("All");
    setSearch("");
    setFilter("all");
    setMenuLimit(36);
  }, [page, snapshot.data.activeSailingId]);
  useEffect(() => {
    setSelectedSailorId(null);
  }, [snapshot.data.activeSailingId]);
  useEffect(() => {
    const scroller = isIOS() ? contentRef.current : window;
    scroller?.scrollTo({ top: 0, behavior: "instant" });
  }, [page]);
  useEffect(() => {
    if (modal) setCelebration(null);
  }, [modal]);
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(preference.matches);
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 5000);
    return () => clearTimeout(t);
  }, [notice]);
  // Scope shared journal records to the active sailing before deriving menus and analytics.
  const data = snapshot.data;
  const sailing =
    data.sailings.find((s) => s.id === data.activeSailingId) ??
    data.sailings[0];
  useLayoutEffect(() => {
    if (!sailing) setPage("Overview");
  }, [sailing]);
  const crew = data.travelers.filter((t) => t.sailingId === sailing?.id);
  const entries = data.entries
    .filter((e) => e.sailingId === sailing?.id)
    .sort((a, b) => b.time.localeCompare(a.time));
  const canChangeSailing = !!sailing && isSailingDate(sailing, today);
  const canChangeCrew = !!sailing && canSetUpCrew(sailing, today);
  const editorSailingId =
    modal && "sailingId" in modal ? modal.sailingId : undefined;
  const editorMatchesSailing =
    !editorSailingId || editorSailingId === sailing?.id;
  useLayoutEffect(() => {
    if (!editorMatchesSailing) setModal(null);
  }, [editorMatchesSailing]);

  function openSailingEditor(editor: SailingEditor) {
    const canEdit = editor.type === "traveler" ? canSetUpCrew : isSailingDate;
    if (sailing && canEdit(sailing, localDate())) {
      setModal({ ...editor, sailingId: sailing.id });
    }
  }
  const localDrinks = data.drinks.filter((d) => d.shipId === sailing?.shipId);
  const localVenues = data.venues.filter((v) => v.shipId === sailing?.shipId);
  const catalog = sailing
    ? catalogForShip(
        sailing.ship,
        sailing.shipId,
        localDrinks,
        localVenues,
        allShips,
      )
    : {
        drinks: [],
        venues: [],
        hasShipMenu: false,
        sourceUrl: null,
        reportedCount: 0,
      };
  const drinks = catalog.drinks;
  const venues = catalog.venues;
  /** Persists the whole next journal; publishes UI state and cross-tab notifications only after success. */
  async function save(
    next: Data,
    message = "Saved to your journal",
    sailingId?: string,
    canEdit = isSailingDate,
    confirmed = false,
  ) {
    if (saving.current || fatal) return false;
    if (sailingId) {
      const trip = data.sailings.find((item) => item.id === sailingId);
      if (!trip || (!confirmed && !canEdit(trip, localDate()))) {
        setError(outsideSailingDates);
        return false;
      }
    }
    saving.current = true;
    setBusy(true);
    setError("");
    try {
      const value = await write(next, snapshot.revision);
      setSnapshot(value);
      channel.current?.postMessage("updated");
      setNotice(message);
      return true;
    } catch (e) {
      setError(
        e instanceof Error
          ? e.name === "ZodError"
            ? "Check the form fields. Names and valid sailing dates are required."
            : e.message
          : "Unable to save.",
      );
      return false;
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }
  /** Saves an editor result and closes its dialog only if persistence succeeds. */
  async function commit(
    next: Data,
    message?: string,
    sailingId?: string,
    canEdit = isSailingDate,
    confirmed = false,
  ) {
    if (!(await save(next, message, sailingId, canEdit, confirmed)))
      return false;
    setModal(null);
    return true;
  }
  async function removeLog(entry: Entry) {
    if (busy || fatal || entry.sailingId !== sailing?.id) return;
    if (!entries.some((item) => item.id === entry.id)) return;
    await commit(
      { ...data, entries: data.entries.filter((item) => item.id !== entry.id) },
      "Drink removed",
      sailing.id,
      isSailingDate,
      true,
    );
  }

  function openLogEditor(entry?: Entry) {
    if (!sailing || busy || fatal) return;
    setError("");
    setModal({ type: "log", sailingId: sailing.id, entry });
  }

  const logConfirmation =
    modal?.type === "delete-log" ||
    (modal?.type === "log" && modal.pending !== undefined);

  function dismissEditor() {
    if (busy) return;
    if (modal?.type === "log" && modal.pending) {
      setModal({ ...modal, pending: undefined });
      setError("");
    } else {
      setModal(null);
    }
  }

  const retail = entries.reduce((n, e) => n + e.priceCents, 0);
  const covered = entries.reduce((n, e) => n + e.coveredCents, 0);
  const discoveredIds = new Set(entries.map((e) => e.drinkId));
  const unique = discoveredIds.size;
  const selectedEntries = entries.filter(
    (e) =>
      (filter === "all" || e.travelerId === filter) &&
      [e.name, e.venueName, e.notes]
        .join(" ")
        .toLocaleLowerCase()
        .includes(search.trim().toLocaleLowerCase()),
  );
  const selectedSailor = crew.find((t) => t.id === selectedSailorId) ?? crew[0];
  const matches = filterDrinks(drinks, search, filter);
  const catalogMatches =
    page === "Drink passport" && discovery !== "All"
      ? matches.filter(
          (d) => discoveredIds.has(d.id) === (discovery === "Tried"),
        )
      : matches;
  const triedOnMenu = drinks.filter((d) => discoveredIds.has(d.id)).length;

  function renderNoMatches(message: string) {
    return (
      <div className="no-matches">
        <Empty text={message} />
        {(search || filter !== "all" || discovery !== "All") && (
          <button
            className="button secondary"
            onClick={() => {
              setSearch("");
              setFilter("all");
              setDiscovery("All");
              setMenuLimit(36);
              document
                .querySelector<HTMLInputElement>(".toolbar input[type=search]")
                ?.focus();
            }}
          >
            Reset filters
          </button>
        )}
      </div>
    );
  }
  /** Renders the shared search/category controls used by the menu and passport views. */
  function renderCatalogControls(label: string) {
    return (
      <div className="toolbar catalog-toolbar">
        <SearchField
          label={label}
          placeholder="Find a drink, brand, or bar…"
          value={search}
          onChange={(value) => {
            setSearch(value);
            setMenuLimit(36);
          }}
        />
        <select
          aria-label="Catalog category"
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value);
            setMenuLimit(36);
          }}
        >
          <option value="all">All categories</option>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <span role="status" className="muted small">
          {catalogMatches.length}{" "}
          {catalogMatches.length === 1 ? "drink" : "drinks"}
        </span>
      </div>
    );
  }
  async function saveLog(
    editor: DrinkLogEditor,
    e: Entry,
    selectedDrink: Drink,
    confirmed = false,
  ) {
    if (!sailing || editor.sailingId !== sailing.id) return;
    const { entry } = editor;
    if (!isSailingDate(sailing, e.sailingDate)) {
      setError("Choose a date within this sailing.");
      return;
    }
    if (entry && !entries.some((log) => log.id === entry.id)) {
      setError("This drink is no longer in the selected sailing.");
      return;
    }
    const saved = await commit(
      {
        ...data,
        drinks: data.drinks.some((d) => d.id === selectedDrink.id)
          ? data.drinks
          : [...data.drinks, selectedDrink],
        venues: [
          ...data.venues,
          ...venues.filter(
            (v) =>
              !data.venues.some((x) => x.id === v.id) &&
              (v.id === e.venueId ||
                Object.hasOwn(selectedDrink.venuePrices, v.id)),
          ),
        ],
        entries: entry
          ? data.entries.map((x) => (x.id === e.id ? e : x))
          : [...data.entries, e],
      },
      entry ? "Drink updated" : "",
      sailing.id,
      isSailingDate,
      confirmed,
    );
    if (saved && !entry) {
      const traveler = crew.find((t) => t.id === e.travelerId)!;
      const reaction = sailorReaction(traveler, [...entries, e], Date.now());
      setSelectedSailorId(traveler.id);
      setCelebration({
        id: uid(),
        name: e.name,
        travelerName: traveler.name,
        characterId: characterFor(traveler),
        mood: reaction.mood,
      });
    }
  }

  function renderLogForm(editor: DrinkLogEditor) {
    return (
      <LogForm
        key={editor.entry?.id ?? "new"}
        sailing={sailing!}
        crew={crew}
        drinks={drinks}
        venues={venues}
        entry={editor.entry}
        busy={busy}
        history={entries}
        allShips={allShips}
        onAllShips={setAllShips}
        hasShipMenu={catalog.hasShipMenu}
        onSave={async (entry, drink) => {
          const date = localDate();
          if (!isSailingDate(sailing!, date)) {
            setError("");
            setModal({
              ...editor,
              pending: {
                entry,
                drink,
                message:
                  date < sailing!.start
                    ? "This sailing hasn’t started yet."
                    : "This sailing has ended.",
              },
            });
            return;
          }
          await saveLog(editor, entry, drink);
        }}
      />
    );
  }
  if (!loaded)
    return (
      <div className="loading">
        <Anchor size={40} />
        <h1>SipAhoy</h1>
        <p>Opening your journal…</p>
      </div>
    );
  return (
    <div className="app" data-motion={reducedMotion ? "paused" : "on"}>
      <main>
        <header className="topbar">
          <div className="header-start">
            <button
              className="icon-btn menu-trigger"
              aria-label="Open menu"
              aria-haspopup="dialog"
              aria-expanded={menuOpen}
              aria-controls={menuOpen ? "navigation-menu" : undefined}
              onClick={() => {
                setCelebration(null);
                setMenuOpen(true);
              }}
            >
              <Menu size={23} />
            </button>
          </div>
          <div className="top-actions">
            {!online && (
              <span className="connection">
                <span className="status-dot gold" />
                Offline
              </span>
            )}
            <button
              className="mobile-brand"
              aria-label="SipAhoy home"
              onClick={() => setPage("Overview")}
            >
              <Brand />
            </button>
          </div>
        </header>
        <div className="content" ref={contentRef}>
          {installation.showIOSOffer && (
            <aside
              className="ios-install-offer"
              aria-label="Add SipAhoy to your Home Screen"
            >
              <img
                src={`${import.meta.env.BASE_URL}apple-touch-icon-180.png`}
                width="48"
                height="48"
                alt=""
              />
              <div>
                <h2>Add SipAhoy to your Home Screen?</h2>
                <p>
                  Keep your cruise journal one tap away. Use Safari’s Share menu
                  to add it.
                </p>
                <div className="ios-install-actions">
                  <button
                    className="button primary"
                    onClick={() => {
                      installation.dismissIOSOffer();
                      setModal({ type: "install" });
                    }}
                  >
                    Show me how
                  </button>
                  <button
                    className="button"
                    onClick={installation.dismissIOSOffer}
                  >
                    Not now
                  </button>
                </div>
              </div>
            </aside>
          )}
          {error && (
            <div className="banner error" role="alert">
              {error} <button onClick={() => location.reload()}>Reload</button>
            </div>
          )}
          {needRefresh && (
            <div className="banner">
              A new version is ready. Save any open form before updating.{" "}
              <button onClick={() => updateServiceWorker(true)}>
                Update app
              </button>
            </div>
          )}
          <div className="page-heading">
            <div>
              <h1>{sailing ? page : "Welcome aboard"}</h1>
              {page !== "Drink log" && (
                <p>
                  {!sailing
                    ? "Start a sailing to make this journal your own."
                    : page === "Overview"
                      ? "Drink totals and package comparisons for this sailing."
                      : page === "Drink passport"
                        ? "See which drinks you’ve tried."
                        : page === "Menus & prices"
                          ? "Search community menus and update your prices."
                          : "Manage sailings, sailors, and drink packages."}
                </p>
              )}
            </div>
            {sailing && page === "Overview" && (
              <button
                className="button primary log-action"
                disabled={
                  busy ||
                  !crew.length ||
                  !drinks.length ||
                  !venues.length ||
                  fatal
                }
                onClick={() => openLogEditor()}
              >
                <Plus size={18} /> Log a drink
              </button>
            )}
          </div>
          {!sailing ? (
            <section className="empty-onboard">
              <div className="nautical">
                <Skipper cycleCharacters />
              </div>
              <h2>Create a sailing</h2>
              <p>
                Add your ship, sailing dates, and sailors to start logging
                drinks.
              </p>
              <button
                className="button primary"
                disabled={fatal}
                onClick={() => setModal({ type: "sailing" })}
              >
                <Plus size={18} /> Create your first sailing
              </button>
              <button
                className="plain demo"
                disabled={busy || fatal}
                onClick={() =>
                  save(
                    demoData(),
                    "Sample sailing loaded — all prices and logs are examples.",
                  )
                }
              >
                Take a look with sample data <ArrowRight size={16} />
              </button>
              <p className="small">
                No account needed. Your journal stays on this device.
              </p>
            </section>
          ) : (
            <>
              <SailingPicker
                sailing={sailing}
                sailings={data.sailings}
                showDates={page === "Sailing & crew"}
                busy={busy || fatal}
                open={sailingPickerOpen}
                setOpen={setSailingPickerOpen}
                onDelete={async (id) => {
                  const trip = data.sailings.find((item) => item.id === id);
                  if (!trip || busy || fatal) return false;
                  const logs = data.entries.filter(
                    (entry) => entry.sailingId === id,
                  ).length;
                  const travelers = data.travelers.filter(
                    (traveler) => traveler.sailingId === id,
                  ).length;
                  if (
                    !confirm(
                      `Delete “${trip.name}”? This permanently deletes its ${logs} drink logs and ${travelers} sailors. Other sailings are kept. This cannot be undone; export a backup first if you want to keep a copy.`,
                    )
                  )
                    return false;
                  const next = removeSailing(data, id);
                  const saved = await save(next, "Sailing deleted");
                  if (saved && !next.sailings.length)
                    setSailingPickerOpen(false);
                  return saved;
                }}
                error={error}
                onSelect={(id) =>
                  save({ ...data, activeSailingId: id }, "Sailing switched")
                }
                onNew={() => setModal({ type: "sailing" })}
                onEdit={
                  page === "Sailing & crew" && canChangeSailing
                    ? () => openSailingEditor({ type: "sailing", sailing })
                    : undefined
                }
              />
              {page === "Overview" && canChangeCrew && crew.length === 0 && (
                <div className="banner">
                  <span>Add sailors to set up your crew before you sail.</span>
                  <button
                    className="button primary"
                    onClick={() => setPage("Sailing & crew")}
                  >
                    Add sailors
                  </button>
                </div>
              )}
              {page === "Overview" && (
                <>
                  <section className="hero hero-with-scene">
                    <div className="hero-copy">
                      <span className="voyage-status">
                        {today < sailing.start
                          ? "Upcoming sailing"
                          : today > sailing.end
                            ? "Sailing complete"
                            : `Day ${1 + (Date.parse(today) - Date.parse(sailing.start)) / 86400000} of ${days(sailing)}`}
                      </span>
                      <h2>{sailing.name}</h2>
                      <p>
                        <Ship size={16} />
                        {sailing.ship}
                        <i /> {dateLabel(sailing.start)} –{" "}
                        {dateLabel(sailing.end)}
                      </p>
                      <div className="hero-bottom">
                        <div className="avatar-stack">
                          {crew.slice(0, 4).map((t) => (
                            <span
                              className="avatar sailor-avatar"
                              key={t.id}
                              title={t.name}
                            >
                              <CharacterPortrait
                                characterId={characterFor(t)}
                                mood={
                                  sailorReaction(t, entries, reactionNow).mood
                                }
                                decorative
                              />
                            </span>
                          ))}
                        </div>
                        <span>
                          {crew.length}{" "}
                          {crew.length === 1 ? "sailor" : "sailors"} ·{" "}
                          {days(sailing)} calendar days
                        </span>
                      </div>
                    </div>
                    <SailingScene
                      scene={openingScene}
                      paused={scenePaused}
                      reducedMotion={reducedMotion}
                      onPause={setScenePaused}
                      key={sailing.id}
                      crew={crew}
                      entries={entries}
                      now={reactionNow}
                      selectedId={selectedSailor?.id}
                    />
                  </section>
                  <section
                    className="stat-grid"
                    aria-label="Sailing statistics"
                  >
                    <Stat
                      label="DRINKS LOGGED"
                      value={entries.length.toString()}
                      detail={`${entries.filter((e) => e.sailingDate === today).length} logged today`}
                      icon={<Martini />}
                    />
                    <Stat
                      label="MENU VALUE"
                      value={money(retail)}
                      detail="At the prices you logged"
                      icon={<Wine />}
                    />
                    <Stat
                      label="COVERED BY PACKAGES"
                      value={money(covered)}
                      detail="Before package costs"
                      icon={<Check />}
                    />
                    <Stat
                      label="DRINKS DISCOVERED"
                      value={unique.toString()}
                      detail="Different drinks logged"
                      icon={<Compass />}
                    />
                  </section>
                  <div className="dashboard-grid">
                    <section className="card">
                      <SectionTitle
                        title="Recent drinks"
                        action={
                          <button
                            className="plain"
                            onClick={() => setPage("Drink log")}
                          >
                            View all <ArrowRight size={15} />
                          </button>
                        }
                      />
                      {entries.length ? (
                        entries
                          .slice(0, 4)
                          .map((e) => (
                            <LogRow
                              key={e.id}
                              entry={e}
                              traveler={crew.find((t) => t.id === e.travelerId)}
                              onClick={() => openLogEditor(e)}
                            />
                          ))
                      ) : (
                        <Empty text="No drinks logged yet." />
                      )}
                    </section>
                    <section className="card package-card">
                      <SectionTitle title="Package comparison" />
                      <PackageCards
                        crew={crew}
                        sailing={sailing}
                        entries={entries}
                      />
                    </section>
                  </div>
                  <section className="card daily-card">
                    <SectionTitle title="Drinks by day" />
                    <div className="daily-chart">
                      {Array.from(
                        { length: Math.min(days(sailing), 60) },
                        (_, i) => {
                          const day = new Date(
                            Date.parse(sailing.start) + i * 86400000,
                          )
                            .toISOString()
                            .slice(0, 10);
                          const logs = entries.filter(
                            (e) => e.sailingDate === day,
                          );
                          const max = Math.max(
                            1,
                            ...Array.from(
                              new Set(entries.map((e) => e.sailingDate)),
                            ).map(
                              (d) =>
                                entries.filter((e) => e.sailingDate === d)
                                  .length,
                            ),
                          );
                          return (
                            <div className="day-column" key={day}>
                              <span>{logs.length || "–"}</span>
                              <div className="bar-track">
                                <div
                                  style={{
                                    height: `${(logs.length / max) * 100}%`,
                                  }}
                                />
                              </div>
                              <strong>{dateLabel(day)}</strong>
                            </div>
                          );
                        },
                      )}
                    </div>
                    {days(sailing) > 60 && (
                      <p className="footnote">Showing the first 60 days.</p>
                    )}
                  </section>
                </>
              )}
              {page === "Drink log" && (
                <section className="card">
                  <div className="toolbar log-toolbar">
                    <SearchField
                      label="Search drink log"
                      placeholder="Find a drink, venue, or note…"
                      value={search}
                      onChange={setSearch}
                    />
                    <select
                      aria-label="Filter by sailor"
                      value={filter}
                      onChange={(e) => setFilter(e.target.value)}
                    >
                      <option value="all">All sailors</option>
                      {crew.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                    <span className="muted small">
                      {selectedEntries.length} drinks
                    </span>
                  </div>
                  {selectedEntries.length
                    ? selectedEntries.map((e) => (
                        <div className="log-with-actions" key={e.id}>
                          <LogRow
                            entry={e}
                            traveler={crew.find((t) => t.id === e.travelerId)}
                            onClick={() => openLogEditor(e)}
                          />
                          <button
                            className="icon-btn danger"
                            aria-label={`Delete ${e.name}`}
                            disabled={busy || fatal}
                            onClick={() => {
                              setError("");
                              setModal({
                                type: "delete-log",
                                sailingId: sailing.id,
                                entry: e,
                              });
                            }}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      ))
                    : renderNoMatches(
                        entries.length
                          ? "No matching drink logs."
                          : "No drinks logged on this sailing yet.",
                      )}
                </section>
              )}
              {page === "Drink passport" && (
                <>
                  <div className="passport-banner">
                    <Compass size={38} />
                    <div>
                      <h2>
                        {unique} {unique === 1 ? "drink" : "drinks"} tried
                      </h2>
                      <p>
                        {triedOnMenu} of {drinks.length} menu drinks logged this
                        sailing
                      </p>
                    </div>
                    <div
                      role="group"
                      aria-label="Filter passport"
                      className="passport-filters"
                    >
                      {(["All", "Tried", "Not tried"] as const).map(
                        (status) => (
                          <button
                            key={status}
                            aria-pressed={status === discovery}
                            onClick={() => {
                              setDiscovery(status);
                              setMenuLimit(36);
                            }}
                          >
                            {status}
                          </button>
                        ),
                      )}
                    </div>
                  </div>
                  {renderCatalogControls("Search drink passport")}
                  {!catalogMatches.length &&
                    renderNoMatches(
                      search || filter !== "all"
                        ? "No drinks match these filters."
                        : discovery === "Tried"
                          ? "No drinks from this menu logged yet."
                          : discovery === "Not tried"
                            ? "You’ve tried every drink on this menu."
                            : "No drinks on this menu.",
                    )}
                  <div className="passport-grid">
                    {[...catalogMatches]
                      .sort(
                        (a, b) =>
                          Number(discoveredIds.has(b.id)) -
                          Number(discoveredIds.has(a.id)),
                      )
                      .slice(0, menuLimit)
                      .map((d) => {
                        const logs = entries.filter((e) => e.drinkId === d.id);
                        return (
                          <article
                            className={
                              "passport-stamp " +
                              (!logs.length ? "untried" : "")
                            }
                            key={d.id}
                          >
                            <div className="stamp-icon">
                              {drinkIcon(d.category)}
                            </div>
                            <span className="eyebrow">{d.category}</span>
                            <h3>{d.name}</h3>
                            <DrinkDescription drink={d} />
                            <p>
                              {logs.length
                                ? `${logs.length} ${logs.length === 1 ? "drink" : "drinks"} · First tried ${dateLabel(logs[logs.length - 1].sailingDate)}`
                                : "Not logged yet"}
                            </p>
                            <span className="stamp-label">
                              {logs.length ? (
                                <>
                                  <Check size={13} /> DISCOVERED
                                </>
                              ) : (
                                "NOT TRIED"
                              )}
                            </span>
                          </article>
                        );
                      })}
                  </div>
                  {catalogMatches.length > menuLimit && (
                    <button
                      className="button secondary full"
                      onClick={() => setMenuLimit(menuLimit + 36)}
                    >
                      Show more drinks
                    </button>
                  )}
                </>
              )}
              {page === "Menus & prices" && (
                <>
                  <div className="banner subtle">
                    <CircleHelp size={17} />
                    <span>
                      Community menus are references, not live inventory.
                      Confirm prices onboard. Your edits take precedence; past
                      logs keep their recorded prices.
                    </span>
                  </div>
                  <div className="section-heading">
                    <h2>{sailing.ship} menu</h2>
                    {canChangeSailing && (
                      <button
                        className="button secondary"
                        onClick={() => openSailingEditor({ type: "drink" })}
                      >
                        <Plus size={16} /> Add a drink
                      </button>
                    )}
                  </div>
                  <p className="footnote catalog-attribution">
                    {catalog.hasShipMenu
                      ? `${catalog.reportedCount} named drinks reported for ${sailing.ship}.`
                      : "No ship-specific community menu is available yet."}{" "}
                    {catalog.sourceUrl && (
                      <a
                        href={catalog.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        View community source
                      </a>
                    )}
                  </p>
                  <label className="picker-checkbox all-ships">
                    <input
                      type="checkbox"
                      checked={allShips}
                      onChange={(e) => {
                        setAllShips(e.target.checked);
                        setMenuLimit(36);
                      }}
                    />{" "}
                    Include community drinks from other ships
                  </label>
                  {renderCatalogControls("Search ship menu")}
                  <div className="menu-grid">
                    {catalogMatches.slice(0, menuLimit).map((d) => (
                      <SailingCard
                        className="menu-item"
                        key={d.id}
                        onClick={
                          canChangeSailing
                            ? () =>
                                openSailingEditor({ type: "drink", drink: d })
                            : undefined
                        }
                      >
                        <span className="drink-icon">
                          {drinkIcon(d.category)}
                        </span>
                        <div>
                          <h3>{d.name}</h3>
                          <DrinkDescription drink={d} />
                          <p>
                            {d.category} ·{" "}
                            {Object.keys(d.venuePrices).length
                              ? `${Object.keys(d.venuePrices).length} venue prices`
                              : "Default price"}
                          </p>
                          <small>
                            {d.community
                              ? d.priceSource === "user"
                                ? "Your price · community drink"
                                : `Community reference · retrieved ${dateLabel(d.community.retrievedAt)}`
                              : "Your saved menu"}
                            {d.community && !d.community.reportedForShip
                              ? " · Other ship"
                              : ""}
                          </small>
                        </div>
                        <strong>
                          {d.priceCents === null
                            ? canChangeSailing
                              ? "Enter price"
                              : "Price unknown"
                            : money(d.priceCents)}
                        </strong>
                      </SailingCard>
                    ))}
                  </div>
                  {catalogMatches.length > menuLimit && (
                    <button
                      className="button secondary full"
                      onClick={() => setMenuLimit(menuLimit + 36)}
                    >
                      Show more drinks
                    </button>
                  )}
                  {!catalogMatches.length &&
                    renderNoMatches(
                      "No matching drinks. Try another search or add a drink to your menu.",
                    )}
                  <section className="card venues-card">
                    <SectionTitle title="Venues" />
                    {shipVenueInfo[sailing.ship] && (
                      <p className="footnote venue-source">
                        Includes ship venues without published drink menus.{" "}
                        <a
                          href={shipVenueInfo[sailing.ship].sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          View official ship venues
                        </a>
                      </p>
                    )}
                    <div className="venue-chips">
                      {venues.map((v) => (
                        <span key={v.id}>
                          <Anchor size={14} />
                          {v.name}
                        </span>
                      ))}
                    </div>
                    {canChangeSailing && (
                      <form
                        className="inline-form"
                        onSubmit={(e) => {
                          e.preventDefault();
                          const form = e.currentTarget;
                          const name = String(
                            new FormData(form).get("name"),
                          ).trim();
                          if (
                            name &&
                            !venues.some(
                              (v) =>
                                v.name.toLowerCase() === name.toLowerCase(),
                            )
                          )
                            save(
                              {
                                ...data,
                                venues: [
                                  ...data.venues,
                                  { id: uid(), shipId: sailing.shipId, name },
                                ],
                              },
                              "Venue added",
                              sailing.id,
                            ).then((ok) => {
                              if (ok) form.reset();
                            });
                          else setError("Enter a unique venue name.");
                        }}
                      >
                        <input
                          name="name"
                          aria-label="New venue name"
                          placeholder="Another favorite spot…"
                          required
                          maxLength={100}
                        />
                        <button className="button secondary" disabled={busy}>
                          <Plus size={16} /> Add venue
                        </button>
                      </form>
                    )}
                  </section>
                </>
              )}
              {page === "Sailing & crew" && (
                <>
                  <div className="section-heading">
                    <div>
                      <h2>Sailors</h2>
                      {canChangeCrew && (
                        <p className="muted">
                          Manage each sailor’s drink package and costs.
                        </p>
                      )}
                    </div>
                    {canChangeCrew && (
                      <button
                        className="button secondary"
                        onClick={() => openSailingEditor({ type: "traveler" })}
                      >
                        <Plus size={16} /> Add sailor
                      </button>
                    )}
                  </div>
                  <div className="crew-grid">
                    {crew.map((t) => {
                      const stats = travelerStats(t, sailing, entries);
                      const { mood } = sailorReaction(t, entries, reactionNow);
                      return (
                        <SailingCard
                          className="card crew-card"
                          key={t.id}
                          onClick={
                            canChangeCrew
                              ? () =>
                                  openSailingEditor({
                                    type: "traveler",
                                    traveler: t,
                                  })
                              : undefined
                          }
                        >
                          <CharacterPortrait
                            characterId={characterFor(t)}
                            mood={mood}
                            decorative
                          />
                          {mood !== "ready" && (
                            <span className="crew-mood-label">
                              {moods[mood].label}
                            </span>
                          )}
                          <h3>{t.name}</h3>
                          <p>
                            {t.hasPackage
                              ? "Drink package"
                              : "No drink package"}
                            {t.hasPackage && stats.cost !== null
                              ? ` · ${money(stats.cost)} drink-only cost${stats.pricing?.estimated ? " (estimate)" : ""}`
                              : ""}
                          </p>
                          <div>
                            <span>{stats.count} drinks logged</span>
                            <strong>{money(stats.retail)} menu value</strong>
                          </div>
                          {canChangeCrew && (
                            <small>
                              Edit sailor & package <ArrowRight size={12} />
                            </small>
                          )}
                        </SailingCard>
                      );
                    })}
                  </div>
                  <section className="card">
                    <SectionTitle title="Package comparisons" />
                    <PackageCards
                      crew={crew}
                      sailing={sailing}
                      entries={entries}
                    />
                  </section>
                </>
              )}
            </>
          )}
          {(previewPr || appVersion) && (
            <footer
              className="app-build-info"
              title={
                previewPr && previewSha ? `Commit ${previewSha}` : undefined
              }
            >
              {previewPr ? `PR #${previewPr} preview` : `Version ${appVersion}`}
            </footer>
          )}
        </div>
      </main>
      {celebration && !modal && (
        <SaveCelebration
          key={celebration.id}
          name={celebration.name}
          characterId={celebration.characterId}
          mood={celebration.mood}
          travelerName={celebration.travelerName}
          onClose={dismissCelebration}
        />
      )}
      {notice && (
        <div className="toast" role="status">
          <Check size={17} />
          {notice}
        </div>
      )}
      {menuOpen && (
        <ModalShell
          title="All aboard"
          className="navigation-menu"
          id="navigation-menu"
          mobileSheet
          onClose={() => setMenuOpen(false)}
        >
          <nav aria-label="Main navigation">
            {sailing ? (
              <>
                <div className="menu-shortcuts">
                  <button
                    className="menu-home"
                    aria-current={page === "Overview" ? "page" : undefined}
                    onClick={() => {
                      setMenuOpen(false);
                      setPage("Overview");
                    }}
                  >
                    <LayoutDashboard size={24} />
                    <span>Home</span>
                  </button>
                  <button
                    className="menu-log"
                    disabled={
                      busy ||
                      !crew.length ||
                      !drinks.length ||
                      !venues.length ||
                      fatal
                    }
                    onClick={() => {
                      setMenuOpen(false);
                      openLogEditor();
                    }}
                  >
                    <Plus size={24} />
                    <span>Log a drink</span>
                  </button>
                </div>
                <div className="menu-session-actions">
                  <button
                    className="menu-destination"
                    disabled={busy || fatal}
                    onClick={() => {
                      setMenuOpen(false);
                      setPage("Overview");
                      setModal({ type: "sailing" });
                    }}
                  >
                    <Plus size={21} />
                    <span>New sailing</span>
                  </button>
                  <button
                    className="menu-destination"
                    disabled={!sailing || busy || fatal}
                    onClick={() => {
                      setMenuOpen(false);
                      setPage("Overview");
                      setSailingPickerOpen(true);
                    }}
                  >
                    <Ship size={21} />
                    <span>Your sailings</span>
                  </button>
                </div>
                {(Object.keys(icons) as Page[])
                  .filter((p) => p !== "Overview")
                  .map((p) => {
                    const Icon = icons[p];
                    return (
                      <button
                        key={p}
                        className="menu-destination"
                        aria-current={page === p ? "page" : undefined}
                        onClick={() => {
                          setMenuOpen(false);
                          setPage(p);
                        }}
                      >
                        <Icon size={21} />
                        <span>{p}</span>
                        <ArrowRight size={17} />
                      </button>
                    );
                  })}
              </>
            ) : (
              <button
                className="menu-destination"
                disabled={busy || fatal}
                onClick={() => {
                  setMenuOpen(false);
                  setModal({ type: "sailing" });
                }}
              >
                <Plus size={21} />
                <span>New sailing</span>
              </button>
            )}
          </nav>
          <div className="menu-footer">
            <button
              className="plain"
              onClick={() => {
                setMenuOpen(false);
                setModal({ type: "credits" });
              }}
            >
              <BookOpen size={18} />
              Licenses &amp; Credits
            </button>
            <p className="footnote" role="status">
              {offlineState === "ready"
                ? "Offline files ready, including all images."
                : offlineState === "unavailable"
                  ? "Offline setup is unavailable. Reopen the app online to try again."
                  : online
                    ? "Downloading offline files. Keep the app open until ready."
                    : "Offline files are not ready. Reconnect to finish downloading."}
            </p>
            <button
              className="plain"
              onClick={() => {
                setMenuOpen(false);
                setModal({ type: "backup" });
              }}
            >
              <ArrowDownToLine size={18} />
              Backups & exports
            </button>
            {!installation.installed && (
              <button
                className="plain install-menu-action"
                onClick={() => {
                  setMenuOpen(false);
                  setModal({ type: "install" });
                }}
              >
                <Download size={18} />
                Install SipAhoy
              </button>
            )}
          </div>
        </ModalShell>
      )}
      {modal && editorMatchesSailing && (
        <ModalShell
          mobileSheet={modal.type === "install"}
          sheetLabel="installation guide"
          title={
            logConfirmation
              ? "Are you sure?"
              : modal.type === "sailing"
                ? modal.sailing
                  ? "Edit sailing"
                  : "Create sailing"
                : modal.type === "traveler"
                  ? modal.traveler
                    ? "Edit sailor"
                    : "Add sailor"
                  : modal.type === "log"
                    ? modal.entry
                      ? "Edit drink log"
                      : "Log a drink"
                    : modal.type === "drink"
                      ? modal.drink
                        ? "Edit menu drink"
                        : "Add menu drink"
                      : modal.type === "install"
                        ? "Install SipAhoy"
                        : modal.type === "credits"
                          ? "Licenses & Credits"
                          : "Backups & exports"
          }
          onClose={dismissEditor}
        >
          {error && (
            <div role="alert" className="banner error">
              {error}
            </div>
          )}
          {modal.type === "sailing" && (
            <SailingForm
              existing={modal.sailing}
              busy={busy}
              onSave={async (s) => {
                const old = modal.sailing;
                let next = {
                  ...data,
                  activeSailingId: s.id,
                  sailings: old
                    ? data.sailings.map((x) => (x.id === s.id ? s : x))
                    : [...data.sailings, s],
                };
                if (!old) {
                  const existingShip = data.sailings.find(
                    (x) => x.ship.toLowerCase() === s.ship.toLowerCase(),
                  );
                  if (existingShip) {
                    s.shipId = existingShip.shipId;
                  } else {
                    const c = shipCatalog(s.shipId);
                    next = {
                      ...next,
                      drinks: [...data.drinks, ...c.drinks],
                      venues: [...data.venues, ...c.venues],
                    };
                  }
                }
                if (
                  data.entries.some(
                    (e) =>
                      e.sailingId === s.id &&
                      old &&
                      isSailingDate(old, e.sailingDate) &&
                      !isSailingDate(s, e.sailingDate),
                  )
                ) {
                  setError(
                    "These dates would exclude an existing drink log. Keep the logged dates within the sailing.",
                  );
                  return;
                }
                const saved = await commit(
                  next,
                  "Sailing saved",
                  modal.sailingId,
                );
                if (saved && !old) setPage("Overview");
              }}
            />
          )}
          {modal.type === "traveler" && sailing && (
            <TravelerForm
              existing={modal.traveler}
              onDelete={
                modal.traveler && canChangeSailing
                  ? async () => {
                      const sailor = modal.traveler!;
                      const count = data.entries.filter(
                        (entry) => entry.travelerId === sailor.id,
                      ).length;
                      if (
                        busy ||
                        fatal ||
                        !isSailingDate(sailing, localDate()) ||
                        !confirm(
                          `Delete “${sailor.name}”? This permanently deletes this sailor and their ${count} drink logs. This cannot be undone.`,
                        )
                      )
                        return;
                      if (
                        await commit(
                          removeSailor(data, sailor.id),
                          "Sailor deleted",
                          modal.sailingId,
                        )
                      ) {
                        if (selectedSailorId === sailor.id)
                          setSelectedSailorId(null);
                        if (filter === sailor.id) setFilter("all");
                      }
                    }
                  : undefined
              }
              defaults={modal.traveler ? undefined : crew.at(-1)}
              defaultCharacter={
                characterIds.find(
                  (id) => !crew.some((t) => characterFor(t) === id),
                ) ?? characterIds[crew.length % characterIds.length]
              }
              sailing={sailing}
              busy={busy}
              onSave={(t) =>
                commit(
                  {
                    ...data,
                    travelers: modal.traveler
                      ? data.travelers.map((x) => (x.id === t.id ? t : x))
                      : [...data.travelers, t],
                  },
                  "Sailor saved",
                  modal.sailingId,
                  canSetUpCrew,
                )
              }
            />
          )}
          {modal.type === "log" && sailing && (
            <div hidden={logConfirmation}>{renderLogForm(modal)}</div>
          )}
          {logConfirmation && (
            <>
              {modal.type === "delete-log" ? (
                <p>Delete “{modal.entry.name}” from this drink log?</p>
              ) : (
                modal.type === "log" && <h3>{modal.pending?.message}</h3>
              )}
              <div className="form-grid">
                <button
                  className="button secondary"
                  autoFocus
                  disabled={busy}
                  onClick={dismissEditor}
                >
                  Cancel
                </button>
                <button
                  className="button primary"
                  disabled={busy}
                  onClick={() => {
                    if (modal.type === "delete-log") {
                      void removeLog(modal.entry);
                    } else if (modal.type === "log" && modal.pending) {
                      void saveLog(
                        modal,
                        modal.pending.entry,
                        modal.pending.drink,
                        true,
                      );
                    }
                  }}
                >
                  Yes
                </button>
              </div>
            </>
          )}
          {modal.type === "drink" && sailing && (
            <DrinkForm
              existing={modal.drink}
              shipId={sailing.shipId}
              venues={venues}
              busy={busy}
              onSave={(d) =>
                commit(
                  {
                    ...data,
                    drinks: data.drinks.some((x) => x.id === d.id)
                      ? data.drinks.map((x) => (x.id === d.id ? d : x))
                      : [...data.drinks, d],
                    venues: [
                      ...data.venues,
                      ...venues.filter(
                        (v) =>
                          !data.venues.some((x) => x.id === v.id) &&
                          Object.hasOwn(d.venuePrices, v.id),
                      ),
                    ],
                  },
                  "Menu saved",
                  modal.sailingId,
                )
              }
            />
          )}
          {modal.type === "credits" && <LicensesCredits />}
          {modal.type === "install" && (
            <InstallGuide installation={installation} />
          )}
          {modal.type === "backup" && (
            <BackupForm
              data={data}
              busy={busy || fatal}
              onRestore={(d) => commit(d, "Backup restored successfully")}
            />
          )}
        </ModalShell>
      )}
    </div>
  );
}
