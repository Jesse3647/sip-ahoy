import { prepareCharacter } from "../artwork";
import { SailorActor } from "../scene/SailorActor";
import { useEffect, useRef, useState } from "react";
import {
  characters,
  characterIds,
  moods,
  type CharacterId,
  type CharacterMood,
} from "../characters";
import { CharacterPortrait } from "./CharacterPortrait";

/** Interactive welcome mascot; optional cycling never changes the saved journal. */
export function Skipper({
  characterId = "skipper",
  mood = "ready",
  travelerName,
  cycleCharacters = false,
  reducedMotion = false,
}: {
  characterId?: CharacterId;
  mood?: CharacterMood;
  travelerName?: string;
  cycleCharacters?: boolean;
  reducedMotion?: boolean;
}) {
  const [cycleIndex, setCycleIndex] = useState(0);
  const nextReady = useRef<number | null>(null);
  const [visible, setVisible] = useState(false);
  const [fading, setFading] = useState(false);
  const [greeting, setGreeting] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const displayedId = cycleCharacters ? characterIds[cycleIndex] : characterId;
  const character = characters[displayedId];
  const cycling = cycleCharacters && !reducedMotion;
  const playing = cycling && visible;
  const perform =
    cycling &&
    mood !== "water" &&
    typeof Element.prototype.animate === "function";
  const expression = greeting && mood !== "water" ? "merry" : mood;

  useEffect(() => {
    nextReady.current = null;
    if (!cycling) return;
    let current = true;
    async function prepareNext() {
      for (let offset = 1; offset < characterIds.length; offset++) {
        const next = (cycleIndex + offset) % characterIds.length;
        const ready = await prepareCharacter(characterIds[next]);
        if (!current) return;
        if (ready) {
          nextReady.current = next;
          return;
        }
      }
    }
    void prepareNext();
    return () => {
      current = false;
    };
  }, [cycling, cycleIndex]);
  useEffect(() => {
    if (!greeting) return;
    const timer = window.setTimeout(() => setGreeting(false), 2600);
    return () => window.clearTimeout(timer);
  }, [greeting]);
  useEffect(() => {
    if (!cycleCharacters) return;
    let inView = false;
    // The installed app reveals the welcome screen after the journal loads.
    // Keep the first sailor's entire turn visible, even on a cold launch.
    const update = () =>
      setVisible(
        inView &&
          !document.hidden &&
          !document.querySelector("#launch.revealing"),
      );
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      update();
    });
    if (button.current) observer.observe(button.current);
    window.addEventListener("sipahoy-revealed", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("sipahoy-revealed", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, [cycleCharacters]);
  useEffect(() => {
    if (!playing) {
      setFading(false);
      return;
    }
    let swap: number | undefined;
    const interval = window.setInterval(() => {
      const next = nextReady.current;
      if (next === null) return;
      setFading(true);
      swap = window.setTimeout(() => {
        setCycleIndex(next);
        setGreeting(false);
        setFading(false);
      }, 250);
    }, 3000);
    return () => {
      window.clearInterval(interval);
      window.clearTimeout(swap);
    };
  }, [playing]);
  return (
    <button
      ref={button}
      data-active={playing}
      className={`skipper ${cycleCharacters ? "cycling" : ""} ${fading ? "is-fading" : ""} ${greeting ? "is-waving" : ""}`}
      aria-label={`Say ahoy to ${character.name}`}
      onClick={() => setGreeting((value) => !value)}
    >
      <span className="mascot-orbit" aria-hidden="true" />
      <span className="mascot-spark spark-one" aria-hidden="true">
        ✦
      </span>
      <span className="mascot-spark spark-two" aria-hidden="true">
        ✧
      </span>
      <span className="mascot-art">
        {perform ? (
          <SailorActor
            key={displayedId}
            characterId={displayedId}
            mood={expression}
            perform
            playing={playing}
            greeting={greeting}
            waveOnEntry
          />
        ) : (
          <CharacterPortrait
            key={expression}
            characterId={displayedId}
            mood={expression}
          />
        )}
      </span>
      <span className="mascot-name" aria-hidden="true">
        {greeting
          ? "Ahoy, friend!"
          : travelerName
            ? `${travelerName} · ${moods[mood].label}`
            : `Meet ${character.name}`}
      </span>
    </button>
  );
}
