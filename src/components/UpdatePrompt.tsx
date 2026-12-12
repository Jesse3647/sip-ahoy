import { useState } from "react";
import { ArrowDownToLine } from "lucide-react";
import { CharacterPortrait } from "./CharacterPortrait";
import { ModalShell } from "./ui";
import "./update.css";

function UpdateArtwork() {
  return (
    <div className="update-art" aria-hidden="true">
      <svg viewBox="0 0 400 176" preserveAspectRatio="xMidYMax slice">
        <circle cx="79" cy="76" r="37" fill="#fff" opacity=".3" />
        <circle cx="79" cy="76" r="29" fill="#ffcd61" />
        <path
          fill="#fff"
          opacity=".85"
          d="M-7 96q0-17 18-17a23 23 0 0 1 44 1q25-5 25 16zm276-30q0-14 17-12a21 21 0 0 1 40 0q20-5 22 12z"
        />
        <path
          stroke="#315488"
          strokeWidth="3"
          strokeLinecap="round"
          fill="none"
          d="M110 33q10 0 15 8 5-10 16-12m134 57q7 0 12 6 5-7 12-7"
        />
        <path fill="#44c8d8" d="M0 110q35-14 80 0t80 0 80 0 80 0 80 0v66H0Z" />
        <path fill="#328adf" d="M0 124q40 18 80 0t80 0 80 0 80 0 80 0v52H0Z" />
        <g stroke="#bdf8ff" strokeWidth="3" strokeLinecap="round">
          <path d="M34 133h31m234 6h22m9 0h4m29-19h22M87 119h19" />
        </g>
      </svg>
      <div className="update-buoy">
        <CharacterPortrait characterId="skipper" mood="cheerful" decorative />
      </div>
      <svg
        className="update-foam"
        viewBox="0 0 400 40"
        preserveAspectRatio="none"
      >
        <path
          fill="#beeeff"
          d="M0 14q32-16 68-4t68 0 68 0 68 0 68 0 68 0v30H0Z"
        />
        <path
          fill="white"
          d="M0 14q30-11 69 2t66 0 66 0 66 0 66 0 67 0v24H0Z"
        />
      </svg>
    </div>
  );
}

export function UpdatePrompt({
  onLater,
  onUpdate,
}: {
  onLater: () => void;
  onUpdate: () => Promise<void>;
}) {
  const [updating, setUpdating] = useState(false);
  const [failed, setFailed] = useState(false);
  async function update() {
    setUpdating(true);
    setFailed(false);
    try {
      await onUpdate();
    } catch {
      setFailed(true);
      setUpdating(false);
    }
  }
  return (
    <ModalShell
      className="update-prompt"
      title="Update ready!"
      onClose={onLater}
    >
      <UpdateArtwork />
      <p>
        A new version of SipAhoy is on board. The app will reload and your saved
        journal will stay on this device.
      </p>
      {failed && (
        <p role="alert">The update couldn’t start. Please try again.</p>
      )}
      <button
        className="button primary full"
        disabled={updating}
        onClick={update}
      >
        <ArrowDownToLine size={18} /> {updating ? "Updating…" : "Update app"}
      </button>
      <button className="button plain" onClick={onLater}>
        Later
      </button>
    </ModalShell>
  );
}
