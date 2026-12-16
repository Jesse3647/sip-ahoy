import { useState } from "react";
import type { CharacterId, CharacterMood } from "../characters";
import { CharacterPortrait } from "../components/CharacterPortrait";
import { SailorBlink } from "../components/SailorBlink";

export function SailorActor({
  characterId,
  mood,
  perform,
}: {
  characterId: CharacterId;
  mood: CharacterMood;
  perform: boolean;
}) {
  // Keep the same animation target while the sheet loads. A missing sheet
  // leaves the regular portrait, blink and whole-body movements intact.
  const [loaded, setLoaded] = useState(false);
  return (
    <span className="sailor-actor" data-loaded={perform && loaded}>
      <span className="sailor-rest">
        <CharacterPortrait characterId={characterId} mood={mood} decorative />
        <SailorBlink characterId={characterId} mood={mood} />
      </span>
      {perform && (
        <span className="sailor-motion">
          <img
            src={`${import.meta.env.BASE_URL}characters/${characterId}-motion.webp`}
            alt=""
            draggable={false}
            onLoad={() => setLoaded(true)}
          />
        </span>
      )}
    </span>
  );
}
