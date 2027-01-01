import { useState } from "react";
import { Check } from "lucide-react";
import {
  uid,
  parseMoney,
  royalCaribbeanPackageTypes,
  type Sailing,
  type Traveler,
} from "../model";
import { royalCaribbeanShips } from "../ships";
import {
  PackagePricingEditor,
  pricingDraft,
  parsePricingDraft,
} from "../PackagePricing";
import { Field } from "../components/ui";
import {
  characterFor,
  characterIds,
  characters,
  type CharacterId,
} from "../characters";
import { CharacterPortrait } from "../components/CharacterPortrait";

/** Inputs for TravelerForm. */
type TravelerFormProps = {
  /** Record being edited; omit to create a new record. */
  existing?: Traveler;
  /** Most recently added traveler on this sailing; copies package settings, never identity or name. */
  defaults?: Traveler;
  /** Suggested unused character for a new sailor; does not copy the previous sailor's identity. */
  defaultCharacter?: CharacterId;
  /** Active trip, including its ship namespace and valid dates. */
  sailing: Sailing;
  /** Disables submission while the parent persists changes. */
  busy: boolean;
  /** Receives the form result; the parent validates the journal, persists it, and closes the dialog. */
  onSave: (t: Traveler) => void;
  onDelete?: () => void;
};

/** Edits one traveler or creates an independent copy of the previous traveler’s package settings. */
export function TravelerForm({
  existing,
  defaults,
  defaultCharacter = "skipper",
  sailing,
  busy,
  onSave,
  onDelete,
}: TravelerFormProps) {
  // Defaults seed package values only; name, ID, and avatar below belong to the new traveler.
  const template = existing ?? defaults;
  const [hasPackage, setHasPackage] = useState(template?.hasPackage ?? false);
  const isRoyalCaribbean = royalCaribbeanShips.some(
    (ship) => ship === sailing.ship,
  );
  const [errorMessage, setErr] = useState("");
  const [pricing, setPricing] = useState(() => pricingDraft(template, sailing));
  const [characterId, setCharacterId] = useState<CharacterId>(
    existing ? characterFor(existing) : defaultCharacter,
  );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        try {
          onSave({
            id: existing?.id ?? uid(),
            sailingId: sailing.id,
            name: String(formData.get("name")).trim(),
            characterId,
            color:
              existing?.color ??
              ["#dba18e", "#8ab3ad", "#ceb46e", "#a8abd0"][
                Math.floor(Math.random() * 4)
              ],
            hasPackage,
            royalCaribbeanPackage:
              isRoyalCaribbean && hasPackage
                ? ((formData.get("package-type") ||
                    undefined) as Traveler["royalCaribbeanPackage"])
                : existing?.royalCaribbeanPackage,
            dailyCostCents: null,
            packagePricing: hasPackage ? parsePricingDraft(pricing) : undefined,
            limitCents:
              hasPackage && formData.get("limit")
                ? parseMoney(String(formData.get("limit")))
                : null,
          });
        } catch (e) {
          setErr((e as Error).message);
        }
      }}
    >
      {errorMessage && (
        <p role="alert" className="form-error">
          {errorMessage}
        </p>
      )}
      {!existing && defaults && (
        <p className="form-note">
          Package settings copied from {defaults.name}. Edit them as needed.
        </p>
      )}
      <Field label="Sailor name">
        <input
          name="name"
          required
          maxLength={100}
          placeholder="What should we call you?"
          defaultValue={existing?.name}
        />
      </Field>
      <fieldset className="character-picker">
        <legend>Choose a sailor character</legend>
        <div className="character-options">
          {characterIds.map((id) => (
            <label
              className="character-option"
              key={id}
              style={{ background: characters[id].color }}
            >
              <input
                type="radio"
                name="character"
                value={id}
                checked={characterId === id}
                onChange={() => setCharacterId(id)}
                aria-label={`${characters[id].name}, ${characters[id].species}`}
              />
              <CharacterPortrait characterId={id} decorative />
              <strong>{characters[id].name}</strong>
              <small>{characters[id].species}</small>
            </label>
          ))}
        </div>
        <p className="footnote">
          Your character reacts to your recent logs. You can change characters
          anytime.
        </p>
      </fieldset>
      <label className="check-field">
        <input
          type="checkbox"
          checked={hasPackage}
          onChange={(e) => setHasPackage(e.target.checked)}
        />
        <span>This sailor has a drink package</span>
      </label>
      {hasPackage && (
        <>
          {isRoyalCaribbean && (
            <Field label="Package type for bottled drink suggestions">
              <select
                name="package-type"
                defaultValue={template?.royalCaribbeanPackage ?? ""}
              >
                <option value="">Unspecified · use menu eligibility</option>
                {Object.entries(royalCaribbeanPackageTypes).map(
                  ([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ),
                )}
              </select>
            </Field>
          )}
          <PackagePricingEditor
            value={pricing}
            onChange={setPricing}
            sailing={sailing}
          />
          <Field label="Maximum covered per drink · USD (optional)">
            <input
              name="limit"
              inputMode="decimal"
              placeholder="Blank = full eligible menu price"
              defaultValue={
                template?.limitCents == null
                  ? ""
                  : (template.limitCents / 100).toFixed(2)
              }
            />
          </Field>
          <p className="form-note">
            Editing package pricing updates comparisons, without changing the
            coverage or prices recorded on past drink logs.
          </p>
        </>
      )}
      <button className="button primary full" disabled={busy}>
        Save sailor <Check size={16} />
      </button>
      {existing && onDelete && (
        <button
          type="button"
          className="button secondary full delete-sailor"
          disabled={busy}
          onClick={onDelete}
        >
          Delete sailor
        </button>
      )}
    </form>
  );
}
