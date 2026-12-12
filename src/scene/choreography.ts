import { deckShows } from "./DeckShows";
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
        arms: {
          left: button.querySelector<SVGGElement>('[data-arm="left"]'),
          right: button.querySelector<SVGGElement>('[data-arm="right"]'),
        },
        portrait: button.querySelector<SVGSVGElement | HTMLElement>(
          ".character-portrait",
        )!,
        blink: button.querySelector<SVGElement>(".sailor-blink")!,
      };
    },
  );
  return { cast, width: bounds.width, height: bounds.height };
}

type Sailor = ReturnType<typeof measure>["cast"][number];

function makeTimeline(
  stage: SVGSVGElement,
  activity: Activity,
  leadIndex: number,
) {
  const { cast, width, height } = measure(stage);
  const lead = cast[leadIndex];
  const side = lead.x <= width / 2 ? 1 : -1;
  const unit = Math.min(height, width);
  // Keep the rally physics and bubble drift intact. Give the shorter acts more time.
  const tempo = {
    wave: 1,
    magic: 1,
    bingo: 1,
    stars: 1,
    confetti: 1,
    castle: 1,
    volley: 1,
    bubbles: 1,
    duck: 1,
    balloons: 1,
    song: 1.4,
    photo: 1.45,
    fireworks: 1.55,
    stowaway: 1.35,
  }[activity];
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
    tracks.push(
      node.animate(frames, {
        delay: delay * tempo,
        duration: duration * tempo,
        easing,
      }),
    );
  }
  // Use a fraction of this limb's own range, never a shared screen angle.
  function gesture(
    sailor: Sailor,
    arm: "left" | "right",
    at: number,
    duration: number,
    heights: number[],
  ) {
    const limb = sailor.arms[arm];
    if (!limb) return; // Both hands stay on the water bottle.
    const { rest, raised } = limb.dataset;
    play(
      limb,
      at,
      duration,
      heights.map((height) => ({
        transform: `rotate(${Number(rest) + (Number(raised) - Number(rest)) * height}deg)`,
        easing: "ease-in-out",
      })),
    );
  }

  function cheer(sailor: Sailor, at: number, duration: number) {
    gesture(sailor, "left", at - 145, duration + 265, [0, 0.74, 1, 0.84, 0]);
    gesture(sailor, "right", at - 75, duration + 265, [0, 0.58, 0.94, 1, 0]);
    if (sailor.portrait.dataset.mood !== "ready") return;
    for (const pose of sailor.portrait.querySelectorAll<SVGGElement>(
      "[data-pose]",
    )) {
      const opacity = pose.dataset.pose === "ready" ? 0 : 1;
      play(pose, at, duration, [{ opacity }, { opacity }]);
    }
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

  return {
    cast,
    width,
    height,
    lead,
    side,
    unit,
    tracks,
    pose,
    props,
    play,
    gesture,
    cheer,
    jump,
  };
}
export type Choreography = ReturnType<typeof makeTimeline>;

export function choreograph(
  stage: SVGSVGElement,
  activity: Activity,
  leadIndex: number,
) {
  const timeline = makeTimeline(stage, activity, leadIndex);
  const {
    cast,
    width,
    height,
    lead,
    side,
    unit,
    tracks,
    props,
    play,
    gesture,
    cheer,
    jump,
  } = timeline;
  const { x, y, size } = lead;
  switch (activity) {
    default:
      deckShows[activity].perform(timeline);
      break;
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
        if (sailor === lead) {
          gesture(
            sailor,
            side === 1 ? "right" : "left",
            1050,
            1360,
            [0, 0.9, 0.52, 1, 0.4, 0],
          );
          jump(sailor, 2940, side * 6);
        } else jump(sailor, 3860 + i * 380, i % 2 ? 4 : -4);
      });
      break;
    }
    case "volley": {
      const diameter = unit * 0.19;
      const hits = Array.from(
        { length: 9 },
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
          x: hits[hits.length - 1].x < width / 2 ? width + diameter : -diameter,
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
            cast.length === 1 && i > 0 && i < hits.length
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
      frames.push(
        pose(exit.x, exit.y, diameter, (hits.length + 1) * 185 * side),
      );
      play(props("ball")[0], 0, (hits.length + 1) * 900, frames);
      break;
    }
    case "bubbles": {
      props("bubble").forEach((bubble, i) => {
        const d = unit * (0.068 + ((i * 7) % 5) * 0.027);
        const overhead = i % 3 === 1;
        const fromLeft = i % 2 === 0;
        const startX = overhead
          ? width * (0.12 + 0.125 * (i % 7))
          : fromLeft
            ? -d
            : width + d;
        const startY = overhead ? -d : height * (0.24 + ((i * 3) % 7) * 0.08);
        const drift =
          width *
          (fromLeft ? 1 : -1) *
          (overhead ? 0.15 : 0.52 + 0.075 * (i % 5));
        // A breeze carries each bubble into view. Those coming from above
        // dip down before rising again and popping.
        const frames = Array.from({ length: 17 }, (_, n) => {
          const t = n / 16;
          const bob = unit * 0.045 * Math.sin(t * Math.PI * 2 + i);
          const px = startX + drift * t + (overhead ? bob : 0);
          const py = overhead
            ? startY + height * (0.4 + (i % 4) * 0.095) * Math.sin(t * 2.2)
            : startY * (1 - 0.62 * t) + bob;
          return pose(px, py, d * (n === 16 ? 1.36 : 1), 0, n === 16 ? 0 : 1);
        });
        play(bubble, i * 275, 3000 + (i % 4) * 310, frames);
      });
      cast.forEach((sailor, i) => {
        const near = sailor.x < width / 2 ? "left" : "right";
        gesture(sailor, near, 450 + i * 530, 2200, [0, 0.48, 0.97, 0.64, 0]);
        jump(sailor, 3450 + i * 530, near === "left" ? -5 : 5);
        gesture(
          sailor,
          near === "left" ? "right" : "left",
          4850 + i * 380,
          2250,
          [0, 0.72, 0.54, 0.98, 0],
        );
      });
      jump(lead, 8330, -side * 5);
      break;
    }
    case "balloons": {
      props("balloon").forEach((balloon, i) => {
        const px = width * (0.07 + (0.86 * ((i * 7) % 20)) / 19);
        const diameter = unit * (0.14 + 0.025 * (i % 4));
        const drift = diameter * (i % 2 ? 1 : -1) * 0.46;
        play(balloon, i * 320, 3100 + (i % 3) * 430, [
          pose(px, -diameter, diameter, -14),
          pose(px + drift, height * 0.32, diameter, 12),
          {
            ...pose(px, height - diameter * 0.42, diameter, -8),
            offset: 0.72,
            easing: "ease-out",
          },
          {
            ...pose(px - drift, height - diameter * 0.95, diameter, 15),
            offset: 0.86,
            easing: "ease-in",
          },
          pose(px - drift * 2, height + diameter, diameter),
        ]);
      });
      cast.forEach((sailor, i) => {
        jump(sailor, 1550 + i * 490, 5);
        jump(sailor, 6020 + i * 460, -6);
      });
      break;
    }
    case "duck": {
      const d = unit * 0.235;
      // Peek in from the edges, then pop up between the sailors.
      const duck = props("duck")[0];
      const deck = height - d * 0.42;
      for (const [start, edge] of [
        [0, -1],
        [2750, 1],
      ]) {
        const outside = width / 2 + edge * (width / 2 + d);
        const inside = width / 2 + edge * (width / 2 - d * 0.55);
        const peek = pose(inside, deck, d, -edge * 14);
        const hidden = pose(outside, deck, d);
        play(
          duck,
          start,
          2400,
          [hidden, peek, pose(inside, deck, d, edge * 6), peek, hidden],
          "ease-in-out",
        );
        cast.forEach((sailor) =>
          gesture(
            sailor,
            edge === 1 ? "right" : "left",
            start + 410,
            1800,
            [0, 0.56, 0.4, 0.53, 0],
          ),
        );
        cast.forEach((sailor) =>
          play(
            sailor.actor,
            start + 350,
            2070,
            [0, 6, 6, 0].map((a) => ({ transform: `rotate(${edge * a}deg)` })),
            "ease-in-out",
          ),
        );
      }
      const center = width / 2;
      play(duck, 5350, 3850, [
        pose(center, height + d, d),
        {
          ...pose(center, deck - d * 0.6, d, -8),
          offset: 0.15,
          easing: "ease-in",
        },
        { ...pose(center, deck, d, 8), offset: 0.28 },
        pose(center, deck, d, -7),
        pose(center, deck, d, 5),
        { ...pose(center, deck, d), offset: 0.84 },
        pose(center, height + d, d),
      ]);
      cast.forEach((sailor, i) => jump(sailor, 6200 + i * 350, 5));
      break;
    }
    case "song": {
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
      // A fixed floor stand lets the singer move freely on either side.
      const micX = x + side * size * 0.18;
      const stand = pose(micX, y + size * 0.64, size * 0.29);
      const offstage = pose(micX, height + size * 0.2, size * 0.29);
      play(props("mic")[0], 0, beat * 10, [
        offstage,
        { ...stand, offset: 0.12 },
        { ...stand, offset: 0.88 },
        offstage,
      ]);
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
