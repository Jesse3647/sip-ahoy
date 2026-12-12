import type { Scene } from "../scenes";
import "./scenery.css";

/** Distant motion stays behind the crew, even during a foreground performance. */
export function Scenery({ venue }: { venue: Scene["id"] }) {
  const indoors = venue === "piano-lounge" || venue === "ship-promenade";
  return (
    <div className="scenery" aria-hidden="true">
      {indoors ? (
        <>
          <i className="light-beam" />
          <i className="light-beam" />
        </>
      ) : venue === "moonlit-deck" ? (
        <i className="shooting-star" />
      ) : (
        [0, 1, 2].map((i) => (
          <svg key={i} className="gull" viewBox="0 0 64 28" fill="#fffaf0">
            <path d="M32 18 Q18 2 0 10 Q16 8 30 23 Z" />
            <path d="M32 18 Q46 2 64 10 Q48 8 34 23 Z" />
            <path d="M26 23 Q30 17 34 17 L42 20 L33 23Z" />
          </svg>
        ))
      )}
      {[14, 29, 45, 63, 74, 90].map((x, i) => (
        <i
          key={x}
          className="sea-glint"
          style={{
            left: x + "%",
            top:
              (indoors || venue === "moonlit-deck"
                ? 9 + ((i * 19) % 38)
                : 36 + ((i * 7) % 14)) + "%",
            animationDelay: -i * 1.15 + "s",
          }}
        />
      ))}
    </div>
  );
}
