import { useState } from "react";
import { Ship } from "lucide-react";
import { shipArtwork } from "../shipArtwork";

/** Verified, locally bundled photos; all other ships use the existing icon. */
export function ShipArtwork({
  ship,
  className = "",
}: {
  ship: string;
  className?: string;
}) {
  const art = shipArtwork[ship];
  const [failedSource, setFailedSource] = useState("");
  const src = art ? `${import.meta.env.BASE_URL}ship-photos/${art.file}` : "";
  return (
    <span className={`ship-artwork ${className}`}>
      {src && failedSource !== src ? (
        <img
          src={src}
          alt={`${ship} — ship photograph`}
          onError={() => setFailedSource(src)}
        />
      ) : (
        <Ship aria-label={ship} size={44} />
      )}
    </span>
  );
}
