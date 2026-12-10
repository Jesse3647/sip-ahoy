import { useEffect, useRef, useState, type CSSProperties } from "react";
import { characterFor, moods, sailorReaction } from "../characters";
import type { Scene } from "../scenes";
import type { Entry, Traveler } from "../model";
import { CharacterPortrait } from "./CharacterPortrait";
import { SailorBlink } from "./SailorBlink";

/** A quiet portrait on this opening's backdrop. New logs bring their sailor into focus. */
export function SailingScene({
  scene,
  crew,
  entries,
  now,
  selectedId,
}: {
  scene: Scene;
  crew: Traveler[];
  entries: Entry[];
  now: number;
  selectedId?: string;
}) {
  const [active, setActive] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const selected = crew.find((sailor) => sailor.id === selectedId) ?? crew[0];
  // Always include the selected sailor; mobile uses two rows for larger crews.
  const visibleCrew = selected
    ? [selected, ...crew.filter((sailor) => sailor.id !== selected.id)].slice(
        0,
        4,
      )
    : [];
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
      data-active={active}
      aria-label={`Sailing scene · ${scene.label}`}
      data-scene={scene.id}
    >
      <img
        className="scene-backdrop"
        src={`${import.meta.env.BASE_URL}scenes/${scene.id}.jpg`}
        alt=""
      />
      <div className="portrait-crew" data-count={visibleCrew.length}>
        {visibleCrew.map((sailor, index) => {
          const { mood } = sailorReaction(sailor, entries, now);
          const characterId = characterFor(sailor);
          return (
            <figure
              className="sailor-closeup"
              key={sailor.id}
              aria-label={
                mood === "ready"
                  ? sailor.name
                  : `${sailor.name} · ${moods[mood].label}`
              }
              data-selected={sailor.id === selected?.id}
              style={
                {
                  "--blink-delay": `${index * -3.7}s`,
                  "--blink-duration": `${7.4 + index * 1.9}s`,
                } as CSSProperties
              }
            >
              <div className="sailor-crop">
                <div className="sailor-face">
                  <CharacterPortrait
                    characterId={characterId}
                    mood={mood}
                    decorative
                  />
                  <SailorBlink characterId={characterId} mood={mood} />
                </div>
              </div>
            </figure>
          );
        })}
      </div>
    </div>
  );
}
