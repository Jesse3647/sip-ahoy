import { useLayoutEffect, useRef } from "react";
import { characterSheet } from "../artwork";
import type { CharacterMood } from "../characters";
import { CharacterPortrait } from "../components/CharacterPortrait";
import { SailorBlink } from "../components/SailorBlink";
import { createSkipper, type Pose } from "./skipperRig";

export function Skipper({
  mood,
  playing,
  greeting,
}: {
  mood: CharacterMood;
  playing: boolean;
  greeting: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const blink = useRef<HTMLSpanElement>(null);

  // Let a greeting finish even if another sailor is tapped or the icon
  // times out while paused. Repeated taps must not snap a raised arm down.
  useLayoutEffect(() => {
    const target = canvas.current!;
    const wave = target.getAnimations().find((track) => track.id === "hello");
    if (wave) {
      if (!playing) wave.pause();
      else if (wave.playState === "paused") wave.play();
    } else if (greeting && playing) {
      target.animate([{}, {}], { id: "hello", duration: 1550 });
    }
  }, [greeting, playing]);

  useLayoutEffect(() => {
    const target = canvas.current!;
    const context = target.getContext("2d");
    if (!context) return;
    const sheet = characterSheet("skipper");
    const draw = createSkipper(context, sheet);
    const idle = target
      .parentElement!.getAnimations()
      .find((a) => a instanceof CSSAnimation);
    let frame = 0;
    let cancelled = false;
    const paint = () => {
      if (cancelled) return;
      const pose: Pose = { left: 0, right: 0, cheer: 0, hello: 0 };
      // Sample the same Web Animations clock as the props. Future cues have
      // null progress and should never override a wave that's in progress.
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
      if (!target.dataset.painted) target.dataset.painted = "true";
      if (playing) frame = requestAnimationFrame(paint);
    };
    // The CSS portrait remains visible if decoding fails.
    void sheet.decode().then(paint, () => {});
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [mood, playing]);

  return (
    <span className="sailor-actor">
      <canvas
        ref={canvas}
        width="384"
        height="384"
        aria-hidden="true"
        className="skipper-rig"
      />
      <CharacterPortrait characterId="skipper" mood={mood} decorative />
      <span className="skipper-eyes" ref={blink}>
        <SailorBlink
          characterId="skipper"
          mood={mood === "cheerful" ? "ready" : mood}
        />
      </span>
    </span>
  );
}
