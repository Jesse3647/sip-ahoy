import { Pencil, Plus, Users } from "lucide-react";
import { characterFor, characters, moods, sailorReaction } from "../characters";
import {
  money,
  travelerStats,
  type Entry,
  type Sailing,
  type Traveler,
} from "../model";
import { CharacterPortrait } from "./CharacterPortrait";
import { SailingCard } from "./ui";

export function CrewList({
  crew,
  sailing,
  entries,
  now,
  onEdit,
}: {
  crew: Traveler[];
  sailing: Sailing;
  entries: Entry[];
  now: number;
  onEdit?: (traveler?: Traveler) => void;
}) {
  return (
    <section aria-label="Sailors">
      <div className="section-heading crew-heading">
        <h2>Sailors</h2>
        {onEdit && (
          <button className="button primary" onClick={() => onEdit()}>
            <Plus size={17} /> Add sailor
          </button>
        )}
      </div>
      {!crew.length && (
        <div className="card crew-empty">
          <Users size={28} aria-hidden="true" />
          <h3>No sailors yet</h3>
          {onEdit && (
            <p>
              Add your first sailor to choose a character and start logging
              drinks.
            </p>
          )}
        </div>
      )}
      <div className="crew-grid">
        {crew.map((sailor) => {
          const stats = travelerStats(sailor, sailing, entries);
          const { mood } = sailorReaction(sailor, entries, now);
          const character = characterFor(sailor);
          return (
            <SailingCard
              key={sailor.id}
              className="card crew-card"
              onClick={onEdit ? () => onEdit(sailor) : undefined}
            >
              <div className="crew-identity">
                <span
                  className="crew-portrait"
                  style={{ backgroundColor: characters[character].color }}
                >
                  <CharacterPortrait
                    characterId={character}
                    mood={mood}
                    decorative
                  />
                </span>
                <div>
                  <h3>{sailor.name}</h3>
                  <span>
                    {mood === "ready"
                      ? characters[character].name
                      : moods[mood].label}
                  </span>
                </div>
                {onEdit && (
                  <span className="crew-edit">
                    <Pencil size={15} aria-hidden="true" />
                    Edit
                  </span>
                )}
              </div>
              <div className="crew-package">
                <strong>
                  {sailor.hasPackage ? "Drink package" : "No drink package"}
                </strong>
                {sailor.hasPackage && (
                  <span>
                    {stats.cost === null
                      ? "Cost to confirm"
                      : money(stats.cost) +
                        " drink-only cost" +
                        (stats.pricing?.estimated ? " (estimate)" : "")}
                  </span>
                )}
              </div>
              <div className="crew-totals">
                <span>
                  <strong>{stats.count}</strong>{" "}
                  {stats.count === 1 ? "drink" : "drinks"} logged
                </span>
                <span>
                  <strong>{money(stats.retail)}</strong> menu value
                </span>
              </div>
            </SailingCard>
          );
        })}
      </div>
    </section>
  );
}
