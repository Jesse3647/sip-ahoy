import type { Scene } from "../scenes";

export const activities = {
  stowaway: "A surprise visitor with a suitcase",
  volley: "Beach ball rally",
  bubbles: "Blowing bubbles",
  song: "Karaoke night",
  balloons: "Sail-away balloon drop",
  duck: "Cruise duck hunt",
  fireworks: "Fireworks at sea",
  photo: "Souvenir photo",
  wave: "Sail-away wave",
  splash: "Poolside fountain show",
  castle: "Building a sandcastle",
  dolphins: "Dolphin spotting",
  stars: "An anchor in the stars",
  bingo: "Shipboard bingo",
  magic: "The captain’s magic show",
};

export type Activity = keyof typeof activities;

// The first option is the venue's signature act. Keep a few shared surprises.
export const programs = {
  "pool-deck": ["volley", "bubbles", "splash", "wave", "balloons"],
  "piano-lounge": ["song", "balloons", "photo", "magic", "bingo"],
  "sunset-deck": ["duck", "photo", "fireworks", "dolphins", "wave"],
  "island-beach": ["volley", "duck", "bubbles", "castle", "dolphins"],
  "ship-promenade": ["photo", "bubbles", "balloons", "magic", "wave"],
  "moonlit-deck": ["fireworks", "song", "photo", "stars", "wave"],
} as const satisfies Record<Scene["id"], readonly Activity[]>;

type Lineup = { activity: Activity; played: Activity[] };

export function nextActivity(
  scene: Scene["id"],
  current?: Lineup,
  draw = Math.random(),
): Lineup {
  const program = programs[scene];
  const played = current?.played ?? [];
  // A visitor can interrupt the show without consuming a regular slot.
  const regular = current?.activity === "stowaway" ? 1 : 11 / 12;
  if (draw >= regular) return { activity: "stowaway", played };
  const seen = played.length === program.length ? [] : played;
  const choices = program.filter(
    (item) => item !== current?.activity && !seen.includes(item),
  );
  const activity = choices[Math.floor((draw / regular) * choices.length)];
  return { activity, played: [...seen, activity] };
}
