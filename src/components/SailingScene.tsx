import { prepareCharacter } from "../artwork";
import { SailorActor } from "../scene/SailorActor";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  Droplet,
  Heart,
  Sparkles,
  Waves,
  Sun,
  Music,
  Star,
} from "lucide-react";
import { characterFor, moods, sailorMood } from "../characters";
import { needsWaterBreak, type RecentDrinkActivity } from "../recentDrinks";
import type { Scene } from "../scenes";
import type { Entry, Traveler } from "../model";
import { Scenery } from "../scene/Scenery";
import { CruiseShow } from "../scene/CruiseShow";

const greetings = {
  skipper: { Icon: Star, color: "#ffb633", interval: 6.1 },
  sunny: { Icon: Sun, color: "#ff983e", interval: 8.2 },
  pip: { Icon: Heart, color: "#f35078", interval: 4.9 },
  finn: { Icon: Waves, color: "#1aaace", interval: 5.5 },
  clawdia: { Icon: Music, color: "#e54f85", interval: 4.4 },
  pearl: { Icon: Sparkles, color: "#9852db", interval: 7.2 },
};
export function SailingScene({
  scene,
  crew,
  entries,
  activity,
  now,
  selectedId,
  paused,
  reducedMotion,
  onPause,
}: {
  scene: Scene;
  crew: Traveler[];
  entries: Entry[];
  activity: ReadonlyMap<string, RecentDrinkActivity>;
  now: number;
  selectedId?: string;
  paused: boolean;
  reducedMotion: boolean;
  onPause: (paused: boolean) => void;
}) {
  const [active, setActive] = useState(false);
  const [greeting, setGreeting] = useState<{
    id: string;
    sequence: number;
  } | null>(null);
  useEffect(() => {
    if (!greeting) return;
    const timer = window.setTimeout(() => setGreeting(null), 1600);
    return () => window.clearTimeout(timer);
  }, [greeting]);
  const stage = useRef<HTMLDivElement>(null);
  const selected = crew.find((sailor) => sailor.id === selectedId) ?? crew[0];
  // Always include the selected sailor; mobile uses two rows for larger crews.
  const visibleCrew = selected
    ? [selected, ...crew.filter((sailor) => sailor.id !== selected.id)].slice(
        0,
        4,
      )
    : [];
  const animated =
    !reducedMotion &&
    visibleCrew.length > 0 &&
    typeof Element.prototype.animate === "function" &&
    typeof ResizeObserver !== "undefined";

  const cast = visibleCrew.map((sailor) => ({
    sailor,
    characterId: characterFor(sailor),
    mood: sailorMood(sailor, entries, now),
  }));
  const backdrop = useRef<HTMLImageElement>(null);
  const [prepared, setPrepared] = useState("");
  // Mood and lead changes reuse the same sheets and must not hide the scene.
  const sheets = [
    ...new Set(cast.map(({ characterId }) => characterId)),
  ].sort();
  const artwork = scene.id + ":" + sheets.join(",");
  const ready = prepared === artwork;
  const playing = ready && active && !paused && animated;
  useEffect(() => {
    let cancelled = false;
    const reveal = () => {
      if (!cancelled) setPrepared(artwork);
    };
    // Only gate the artwork. A slow or missing file must never block the journal.
    const timeout = window.setTimeout(reveal, 1500);
    void Promise.allSettled([
      backdrop.current!.decode(),
      ...sheets.map(prepareCharacter),
    ]).then(() => {
      window.clearTimeout(timeout);
      reveal();
    });
    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [artwork]);
  useEffect(() => {
    let inView = false;
    const update = () => setActive(inView && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      update();
    });
    if (stage.current) observer.observe(stage.current);
    document.addEventListener("visibilitychange", update);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  return (
    <div
      className="sailing-scene"
      ref={stage}
      style={{ visibility: ready ? "visible" : "hidden" }}
      data-active={playing}
      aria-label={`Sailing scene · ${scene.label}`}
      data-scene={scene.id}
    >
      <img
        ref={backdrop}
        fetchPriority="high"
        className="scene-backdrop"
        src={`${import.meta.env.BASE_URL}scenes/${scene.id}.jpg`}
        alt=""
      />
      {animated && <Scenery venue={scene.id} />}
      <div className="portrait-crew" data-count={visibleCrew.length}>
        {cast.map(({ sailor, mood, characterId }, index) => {
          const { Icon, color, interval } = greetings[characterId];
          const responding = greeting?.id === sailor.id;
          return (
            <figure
              className="sailor-closeup"
              key={sailor.id}
              aria-label={
                mood === "ready"
                  ? sailor.name
                  : `${sailor.name} · ${moods[mood].label}`
              }
              data-greeting={responding}
              data-selected={sailor.id === selected?.id}
              style={
                {
                  "--blink-delay": `${index * -3.7}s`,
                  "--blink-duration": `${interval + index * 0.4}s`,
                } as CSSProperties
              }
            >
              <div className="sailor-crop">
                <button
                  type="button"
                  className="sailor-face"
                  aria-label={`Say hello to ${sailor.name}`}
                  onClick={() =>
                    setGreeting((previous) => ({
                      id: sailor.id,
                      sequence: (previous?.sequence ?? 0) + 1,
                    }))
                  }
                >
                  <SailorActor
                    key={`${characterId}:${mood}:${animated}`}
                    characterId={characterId}
                    mood={mood}
                    perform={animated}
                    playing={playing}
                    greeting={responding}
                  />
                  {responding && (
                    <Icon
                      key={greeting.sequence}
                      className="sailor-hello"
                      aria-hidden="true"
                      color="white"
                      fill={color}
                      style={{ backgroundColor: color }}
                    />
                  )}
                </button>
              </div>
              {needsWaterBreak(activity.get(sailor.id)) && (
                <span
                  className="sailor-water-break"
                  role="img"
                  aria-label="Consider a water break"
                >
                  <Droplet size={15} fill="currentColor" aria-hidden="true" />
                  <span aria-hidden="true">Water break?</span>
                </span>
              )}
            </figure>
          );
        })}
      </div>
      {animated && (
        <CruiseShow
          key={JSON.stringify([
            scene.id,
            ...cast.map(({ sailor, mood, characterId }) => [
              sailor.id,
              mood,
              characterId,
            ]),
          ])}
          venue={scene.id}
          cast={cast.map(({ characterId }) => characterId)}
          playing={playing}
          paused={paused}
          onPause={onPause}
        />
      )}
    </div>
  );
}
