import { useLayoutEffect, useRef, useState } from "react";
import { characterSheet } from "../artwork";
import type { CharacterId, CharacterMood } from "../characters";
import { CharacterPortrait } from "../components/CharacterPortrait";
import { SailorBlink } from "../components/SailorBlink";
import { createClawdia } from "./clawdiaRig";
import { createFinn, createPip, createSunny } from "./flipperRig";
import { createPearl } from "./pearlRig";
import { pivots, type Pose } from "./rig";
import { createSkipper } from "./skipperRig";

const rigs = {
  skipper: createSkipper,
  sunny: createSunny,
  pip: createPip,
  finn: createFinn,
  clawdia: createClawdia,
  pearl: createPearl,
};

export function SailorActor({
  characterId,
  mood,
  perform,
  playing,
  greeting,
  waveOnEntry = false,
}: {
  characterId: CharacterId;
  mood: CharacterMood;
  perform: boolean;
  playing: boolean;
  greeting: boolean;
  waveOnEntry?: boolean;
}) {
  const entryWave = useRef(waveOnEntry);
  const canvas = useRef<HTMLCanvasElement>(null);
  const blink = useRef<HTMLSpanElement>(null);
  const [painted, setPainted] = useState(false);
  const [x, y] = pivots[characterId];

  // Let a greeting finish even if another sailor is tapped or the icon
  // times out while paused. Repeated taps must not snap a raised arm down.
  useLayoutEffect(() => {
    const target = canvas.current;
    if (!target || !painted) return;
    const wave = target.getAnimations().find((track) => track.id === "hello");
    if (wave) {
      if (!playing) wave.pause();
      else if (wave.playState === "paused") wave.play();
    } else if (playing && (greeting || entryWave.current)) {
      // Let the welcome portrait fade in before lifting the waving arm.
      target.animate([{}, {}], {
        id: "hello",
        delay: entryWave.current && !greeting ? 250 : 0,
        duration: 1550,
      });
      entryWave.current = false;
    }
  }, [greeting, playing, painted]);

  useLayoutEffect(() => {
    const target = canvas.current;
    if (!target || (!playing && target.dataset.painted)) return;
    const context = target.getContext("2d");
    if (!context) return;
    const sheet = characterSheet(characterId);
    const draw = rigs[characterId](context, sheet);
    const idle = target
      .parentElement!.getAnimations()
      .find((a) => a instanceof CSSAnimation);
    let frame = 0;
    let cancelled = false;
    const paint = () => {
      const pose: Pose = { left: 0, right: 0, cheer: 0, hello: 0 };
      // A future cue has null progress and must not override a current one.
      for (const track of target.getAnimations()) {
        const t = track.effect!.getComputedTiming().progress;
        const id = track.id;
        if (
          t != null &&
          (id === "left" || id === "right" || id === "cheer" || id === "hello")
        )
          pose[id] = t;
      }
      const tilt = draw(pose, mood, Number(idle?.currentTime ?? 0));
      blink.current!.style.transform = `rotate(${tilt}deg)`;
      if (playing) frame = requestAnimationFrame(paint);
    };
    // On a decode failure the portrait and its original eyelids stay visible.
    void sheet.decode().then(
      () => {
        if (cancelled) return;
        paint();
        setPainted(true);
      },
      () => {},
    );
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [characterId, mood, playing]);

  return (
    <span className="sailor-actor">
      {perform && (
        <canvas
          ref={canvas}
          width="384"
          height="384"
          aria-hidden="true"
          className="sailor-rig"
          data-painted={painted || undefined}
        />
      )}
      <CharacterPortrait characterId={characterId} mood={mood} decorative />
      <span
        className="sailor-eyes"
        ref={blink}
        style={{ transformOrigin: `${(x / 384) * 100}% ${(y / 384) * 100}%` }}
      >
        <SailorBlink
          characterId={characterId}
          mood={painted && mood === "cheerful" ? "ready" : mood}
        />
      </span>
    </span>
  );
}
