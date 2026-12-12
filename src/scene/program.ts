import type { Scene } from "../scenes";

export const activities = {
  stowaway: "A surprise visitor with a suitcase",
  volley: "Beach ball rally",
  bubbles: "Blowing bubbles",
  song: "Karaoke night",
  dance: "Sail-away dance",
  kite: "Flying a kite",
  fireworks: "Fireworks at sea",
  photo: "Souvenir photo",
};

export type Activity = keyof typeof activities;

// The first option is the venue's signature act. Keep a few shared surprises.
export const programs = {
  "pool-deck": ["volley", "bubbles", "dance"],
  "piano-lounge": ["song", "dance", "photo"],
  "sunset-deck": ["kite", "photo", "fireworks"],
  "island-beach": ["volley", "kite", "bubbles"],
  "ship-promenade": ["photo", "bubbles", "dance"],
  "moonlit-deck": ["fireworks", "song", "photo"],
} as const satisfies Record<Scene["id"], readonly Activity[]>;

export function nextActivity(
  scene: Scene["id"],
  previous?: Activity,
  draw = Math.random(),
): Activity {
  // Reserve one in twelve draws for a visitor from elsewhere on the ship.
  const regular = previous === "stowaway" ? 1 : 11 / 12;
  if (draw >= regular) return "stowaway";
  const options = programs[scene].filter((item) => item !== previous);
  return options[Math.floor((draw / regular) * options.length)];
}
