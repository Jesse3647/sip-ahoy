import { moods } from "../characters";
import type { Activity } from "./program";

// Coordinates are CSS pixels in the stage. Props are drawn around (0,0) at 100px.
// Every action uses the same clock, including the pause between performances.
function pose(
  x: number,
  y: number,
  size: number,
  angle = 0,
  opacity = 1,
): Keyframe {
  return {
    transform: `translate(${x}px,${y}px) rotate(${angle}deg) scale(${size / 100})`,
    opacity,
  };
}

function measure(stage: SVGSVGElement) {
  const bounds = stage.getBoundingClientRect();
  const cast = Array.from(
    stage.parentElement!.querySelectorAll<HTMLElement>(".sailor-face"),
    (button) => {
      const rect = button.getBoundingClientRect();
      return {
        x: rect.left + rect.width / 2 - bounds.left,
        y: rect.top - bounds.top,
        size: rect.width,
        actor: button.querySelector<HTMLElement>(".sailor-actor")!,
        portrait: button.querySelector<HTMLElement>(".character-portrait")!,
        blink: button.querySelector<SVGElement>(".sailor-blink")!,
      };
    },
  );
  return { cast, width: bounds.width, height: bounds.height };
}

type Sailor = ReturnType<typeof measure>["cast"][number];

export function choreograph(
  stage: SVGSVGElement,
  activity: Activity,
  leadIndex: number,
) {
  const { cast, width, height } = measure(stage);
  const lead = cast[leadIndex];
  const { x, y, size } = lead;
  const side = x <= width / 2 ? 1 : -1;
  const unit = Math.min(height, width);
  const tracks: Animation[] = [];
  const props = (name: string) =>
    Array.from(stage.querySelectorAll<SVGGElement>(`[data-prop="${name}"]`));
  function play(
    node: Element,
    delay: number,
    duration: number,
    frames: Keyframe[],
    easing = "linear",
  ) {
    tracks.push(node.animate(frames, { delay, duration, easing }));
  }
  function cheer(sailor: Sailor, at: number, duration: number) {
    // Use the raised-arm sprite briefly. Never replace a water-break or winking pose.
    if (sailor.portrait.dataset.mood !== "ready") return;
    const frame = { backgroundPosition: moods.cheerful.position };
    play(sailor.portrait, at, duration, [frame, frame]);
    play(sailor.blink, at, duration, [
      { visibility: "hidden" },
      { visibility: "hidden" },
    ]);
  }
  function jump(sailor: Sailor, apex: number, tilt: number, lift = 0.075) {
    const dy = sailor.size * lift;
    play(sailor.actor, apex - 340, 730, [
      { transform: "none", offset: 0 },
      {
        transform: "translateY(2px) scaleY(.96)",
        offset: 0.16,
        easing: "ease-out",
      },
      {
        transform: `translateY(${-dy}px) rotate(${tilt}deg)`,
        offset: 0.47,
        easing: "ease-in",
      },
      { transform: "translateY(1px) scaleY(.97)", offset: 0.82 },
      { transform: "none" },
    ]);
    cheer(sailor, apex - 195, 455);
  }

  switch (activity) {
    case "stowaway": {
      const d = unit * 0.245;
      const deck = height - d * 0.42;
      const stop = Math.min(
        width - d * 0.6,
        Math.max(d * 0.6, x + side * d * 0.55),
      );
      const steps: Keyframe[] = [];
      for (let i = 0; i <= 60; i++) {
        // Scuttle in, wave a claw at the lead sailor, then race for the gangway.
        const dx =
          i < 21
            ? -d + ((stop + d) * i) / 21
            : stop + (width + d - stop) * Math.max(0, (i - 37) / 23);
        const walking = i < 21 || i > 37;
        steps.push(
          pose(
            dx,
            deck - (walking && i % 2 ? 3 : 0),
            d,
            walking ? (i % 2 ? 4 : -4) : 0,
          ),
        );
      }
      play(props("porter")[0], 0, 6000, steps);
      props("legs").forEach((legs, i) =>
        play(
          legs,
          0,
          6000,
          steps.map((_, j) => ({
            transform: `translateY(${(j < 21 || j > 37) && (i + j) % 2 ? -6 : 0}px)`,
          })),
        ),
      );
      play(
        props("claw")[side === 1 ? 0 : 1],
        2100,
        1530,
        [0, -28, 4, -28, 4, -28, 0].map((angle) => ({
          transform: `rotate(${angle}deg)`,
          transformOrigin: "23px 15px",
          easing: "ease-in-out",
        })),
      );
      cast.forEach((sailor, i) => {
        if (sailor === lead) jump(sailor, 2940, side * 6);
        else jump(sailor, 3860 + i * 380, i % 2 ? 4 : -4);
      });
      break;
    }
    case "volley": {
      const diameter = unit * 0.19;
      const hits = Array.from(
        { length: 4 },
        (_, i) => cast[(leadIndex + i) % cast.length],
      );
      const stops = [
        { x: side === 1 ? -diameter : width + diameter, y: height * 0.42 },
        ...hits.map((sailor, i) => {
          jump(sailor, 900 + i * 900, i % 2 ? -5 : 5);
          return {
            x: sailor.x,
            y: sailor.y - diameter * 0.43 - sailor.size * 0.03,
          };
        }),
        {
          x: hits[3].x < width / 2 ? width + diameter : -diameter,
          y: height * 0.48,
        },
      ];
      // Sample each parabola so spin, lateral travel and gravity stay in sync.
      const frames: Keyframe[] = [];
      for (let i = 0; i < stops.length - 1; i++) {
        const a = stops[i],
          b = stops[i + 1];
        const rise = Math.max(5, (a.y + b.y) / 2 - diameter * 0.62);
        for (let n = 0; n < 24; n++) {
          const t = n / 24;
          const drift =
            cast.length === 1 && i > 0 && i < 4
              ? Math.sin(Math.PI * t) * width * 0.12 * (i % 2 ? 1 : -1)
              : 0;
          frames.push(
            pose(
              a.x + (b.x - a.x) * t + drift,
              a.y + (b.y - a.y) * t - 4 * rise * t * (1 - t),
              diameter,
              (i + t) * 185 * side,
            ),
          );
        }
      }
      const exit = stops[stops.length - 1];
      frames.push(pose(exit.x, exit.y, diameter, 5 * 185 * side));
      play(props("ball")[0], 0, 4500, frames);
      break;
    }
    case "bubbles": {
      const wandX = x + side * size * 0.29,
        wandY = y + size * 0.46;
      const wand = pose(wandX, wandY, size * 0.24, side * 23);
      play(props("wand")[0], 100, 4010, [
        { ...pose(x, y + size * 0.72, 0), offset: 0 },
        { ...wand, offset: 0.12 },
        { ...wand, offset: 0.88 },
        pose(x, y + size * 0.72, 0),
      ]);
      play(
        lead.actor,
        0,
        4100,
        [0, 6, 2, 5, 0].map((a) => ({ transform: `rotate(${side * a}deg)` })),
        "ease-in-out",
      );
      props("bubble").forEach((bubble, i) => {
        const d = unit * (0.064 + ((i * 7) % 5) * 0.027);
        const endX = wandX + side * width * (0.05 + 0.055 * ((i * 5) % 7));
        const endY = height * (0.09 + 0.045 * (i % 5));
        play(bubble, 570 + i * 280, 1650 + (i % 3) * 340, [
          pose(wandX, wandY, 2),
          {
            ...pose(wandX + side * d * 0.45, wandY - d * 0.85, d),
            offset: 0.22,
          },
          pose((wandX + endX) / 2, (wandY + endY) / 2, d),
          { ...pose(endX, endY, d * 1.1), offset: 0.93 },
          pose(endX, endY, d * 1.45, 0, 0),
        ]);
      });
      cast.forEach((sailor, i) =>
        jump(sailor, sailor === lead ? 4900 : 2100 + i * 530, -side * 5),
      );
      break;
    }
    case "kite": {
      const hand = { x: x + side * 0.18 * size, y: y + 0.68 * size };
      const flight: Keyframe[] = [],
        line: Keyframe[] = [];
      for (let i = 0; i <= 90; i++) {
        const t = i / 90;
        const reach = Math.sin((Math.PI / 2) * Math.min(1, t * 4, (1 - t) * 5));
        const kx = Math.min(
          width - 116,
          width *
            ((side === 1 ? 0.66 : 0.27) + 0.105 * Math.sin(4 * Math.PI * t)),
        );
        const ky = height * (0.19 + 0.055 * Math.cos(6 * Math.PI * t));
        const dx = (kx - hand.x) * reach,
          dy = (ky - hand.y) * reach;
        const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
        line.push(pose(hand.x, hand.y, Math.hypot(dx, dy), angle, reach));
        flight.push(
          pose(
            hand.x + dx,
            hand.y + dy,
            unit * 0.195 * reach,
            side * 18 + 19 * Math.sin(5 * Math.PI * t),
          ),
        );
      }
      play(props("kite")[0], 100, 5700, flight);
      play(props("line")[0], 100, 5700, line);
      play(
        lead.actor,
        100,
        5700,
        [0, -5, -2, -6, -2, -5, 0].map((a) => ({
          transform: `rotate(${a * side}deg)`,
        })),
      );
      cast.forEach((sailor, i) => {
        if (sailor !== lead) jump(sailor, 1200 + i * 720, side * 4);
      });
      break;
    }
    case "song":
    case "dance": {
      const solo = activity === "song";
      const beat = 480;
      const sway = [0, 1, -1, 1, -1, 1, -1, 1, -1, 1, 0];
      cast.forEach((sailor, i) => {
        const direction = i % 2 ? -1 : 1;
        play(
          sailor.actor,
          0,
          beat * 10,
          sway.map((n) => ({
            transform: `translateY(${-Math.abs(n) * sailor.size * 0.034}px) rotate(${direction * n * 7}deg)`,
            easing: "ease-in-out",
          })),
        );
        for (let j = i % 2; j < 5; j += 2)
          cheer(sailor, beat * (j * 2 + 0.4), beat * 1.4);
      });
      props(solo ? "mic" : "maraca").forEach((prop, i) => {
        const hand = solo ? side : i === 0 ? -1 : 1;
        play(
          prop,
          0,
          beat * 10,
          sway.map((n, j) => {
            const swing = n * (leadIndex % 2 ? -1 : 1);
            const px = x + size * (hand * (solo ? 0.15 : 0.335) + swing * 0.04);
            const py = y + size * (solo ? 0.63 : 0.57 + hand * swing * 0.112);
            const scale = j === 0 || j === 10 ? 0 : 1;
            return {
              ...pose(
                px,
                py,
                scale * size * (solo ? 0.31 : 0.34),
                hand * (solo ? -24 : 29) + swing * 16,
              ),
              easing: "ease-in-out",
            };
          }),
        );
      });
      props("note").forEach((note, i) => {
        const dir = i % 2 ? -1 : 1;
        const d = unit * (i % 3 ? 0.085 : 0.11);
        play(note, 420 + i * 410, 1410, [
          pose(x + dir * size * 0.25, y + size * 0.5, 0),
          pose(x + dir * size * 0.38, y + size * 0.18, d, dir * 14),
          pose(x + dir * size * 0.24, y * 0.61, d, -dir * 15),
          pose(x + dir * size * 0.39, 5, d * 0.5, dir * 10, 0),
        ]);
      });
      break;
    }
    case "photo": {
      const px = width * 0.5,
        py = height * 0.78;
      const camera = pose(px, py, unit * 0.275);
      play(props("camera")[0], 0, 3020, [
        pose(px, height * 1.3, unit * 0.275, -16),
        { ...camera, offset: 0.24 },
        { ...camera, offset: 0.83 },
        pose(px, height * 1.3, unit * 0.275, 12),
      ]);
      cast.forEach((sailor, i) => {
        const lean = sailor.x > px ? -6 : 6;
        play(
          sailor.actor,
          220 + i * 65,
          2300,
          [0, lean, lean, lean, 0].map((a) => ({
            transform: `rotate(${a}deg)`,
          })),
        );
        cheer(sailor, 830 + i * 90, 1250);
      });
      play(props("flash")[0], 1440, 420, [
        pose(px, py, 0),
        pose(px, py, unit * 0.62),
        pose(px, py, unit * 0.77, 0, 0),
      ]);
      const print = pose(px, height * 0.21, unit * 0.312, -10);
      play(props("print")[0], 1730, 3920, [
        pose(px, py, 0),
        { ...print, offset: 0.29, easing: "ease-in-out" },
        { ...pose(px, height * 0.2, unit * 0.312, 5), offset: 0.78 },
        pose(width * 1.3, -height * 0.2, unit * 0.2, 40),
      ]);
      jump(lead, 3440, 5);
      break;
    }
    case "fireworks": {
      props("firework").forEach((burst, i) => {
        const px = width * [0.24, 0.61, 0.42][i],
          py = height * [0.27, 0.31, 0.2][i];
        const at = 650 + i * 1350;
        const d = unit * [0.43, 0.52, 0.57][i];
        play(burst, at - 610, 2100, [
          pose(px, height * 0.55, 3, 0, 0),
          { ...pose(px, py, 7), offset: 0.29, easing: "ease-out" },
          { ...pose(px, py, d), offset: 0.54 },
          pose(px, py + height * 0.1, d * 1.18, 0, 0),
        ]);
        const sailor = cast[(leadIndex + i) % cast.length];
        jump(sailor, at + 420, i === 1 ? 6 : -6);
      });
      break;
    }
  }
  return tracks;
}
