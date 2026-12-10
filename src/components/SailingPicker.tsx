import {
  Anchor,
  CalendarDays,
  Check,
  ChevronDown,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { days, isSailingDate, type Sailing } from "../model";
import { dateLabel } from "../formatting";
import { ModalShell } from "./ui";

const fullDate = (date: string) =>
  new Date(`${date}T12:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

export function SailingPicker({
  sailing,
  sailings,
  today,
  showDates,
  busy,
  error,
  onSelect,
  onNew,
  onEdit,
  open,
  setOpen,
  onDelete,
}: {
  sailing: Sailing;
  sailings: Sailing[];
  today: string;
  showDates: boolean;
  busy: boolean;
  error: string;
  onSelect: (id: string) => Promise<boolean>;
  onNew: () => void;
  onEdit?: () => void;
  open: boolean;
  setOpen: (open: boolean) => void;
  onDelete: (id: string) => Promise<boolean>;
}) {
  return (
    <>
      <div className="sailing-switch">
        <button
          className="sailing-picker-trigger"
          aria-label={`Change sailing: ${sailing.name}`}
          aria-haspopup="dialog"
          aria-expanded={open}
          disabled={busy}
          onClick={() => setOpen(true)}
        >
          <span className="sailing-marker">
            <Anchor size={22} aria-hidden="true" />
          </span>
          <span className="sailing-picker-copy">
            <strong>{sailing.name}</strong>
            <span className="sailing-picker-ship">{sailing.ship}</span>
            {showDates && (
              <span className="sailing-picker-dates">
                {dateLabel(sailing.start)} – {dateLabel(sailing.end)} ·{" "}
                {days(sailing)} calendar days
              </span>
            )}
          </span>
          <ChevronDown size={18} aria-hidden="true" />
        </button>
        {onEdit && (
          <button
            className="sailing-add"
            aria-label="Edit sailing"
            onClick={onEdit}
            disabled={busy}
          >
            <Pencil size={16} aria-hidden="true" />
            <span className="sailing-edit-label">Edit sailing</span>
          </button>
        )}
        <button
          className="sailing-add"
          aria-label="New sailing"
          onClick={onNew}
          disabled={busy}
        >
          <Plus size={20} />
          <span className="new-sailing-label">New sailing</span>
        </button>
      </div>
      {open && (
        <ModalShell
          title="Your sailings"
          className="sailing-picker-modal"
          onClose={() => {
            if (!busy) setOpen(false);
          }}
        >
          {error && (
            <div className="banner error" role="alert">
              {error}
            </div>
          )}
          <div className="sailing-options">
            {sailings.map((trip) => (
              <div key={trip.id} className="sailing-option-group">
                <button
                  className="sailing-option"
                  aria-label={`Select ${trip.name}`}
                  aria-pressed={trip.id === sailing.id}
                  disabled={busy}
                  onClick={async () => {
                    if (trip.id === sailing.id || (await onSelect(trip.id)))
                      setOpen(false);
                  }}
                >
                  <span className="sailing-marker">
                    <Anchor size={22} aria-hidden="true" />
                  </span>
                  <span className="sailing-option-copy">
                    <strong>{trip.name}</strong>
                    <span className="sailing-option-ship">{trip.ship}</span>
                    <span className="sailing-option-dates">
                      <CalendarDays size={14} aria-hidden="true" />
                      <span>
                        {fullDate(trip.start)} – {fullDate(trip.end)}
                      </span>
                    </span>
                  </span>
                  {trip.id === sailing.id && (
                    <Check
                      className="sailing-selected"
                      size={16}
                      aria-hidden="true"
                    />
                  )}
                </button>
                {isSailingDate(trip, today) && (
                  <button
                    className="sailing-delete"
                    aria-label={`Delete ${trip.name}`}
                    disabled={busy}
                    onClick={() => onDelete(trip.id)}
                  >
                    <Trash2 size={16} /> Delete sailing
                  </button>
                )}
              </div>
            ))}
          </div>
          <button
            className="button primary full sailing-picker-create"
            disabled={busy}
            onClick={() => {
              setOpen(false);
              onNew();
            }}
          >
            <Plus size={18} /> Plan a new sailing
          </button>
        </ModalShell>
      )}
    </>
  );
}
