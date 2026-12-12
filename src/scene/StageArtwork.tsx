import { deckShows } from "./DeckShows";
import type { CharacterId } from "../characters";
import type { Activity } from "./program";

const gold = "#ffd256";
const coral = "#ff5f63";
const aqua = "#22d9ec";
const palette = [gold, coral, aqua, "#fff8cb", "#b198ff"];

function BeachBall() {
  return (
    <g data-prop="ball">
      <defs>
        <radialGradient id="ball-light" cx=".33" cy=".21" r=".8">
          <stop stopColor="white" stopOpacity=".55" />
          <stop offset=".52" stopColor="white" stopOpacity="0" />
          <stop offset="1" stopColor="#1c2756" stopOpacity=".36" />
        </radialGradient>
      </defs>
      <circle r="49" fill="#fffdf0" stroke="#fff7e7" strokeWidth="2" />
      <path
        fill="#ff424e"
        d="M-14 -18 Q-3 -55 32 -37 A49 49 0 0 1 49 0 Q27 -27 -14 -18"
      />
      <path
        fill="#08bddf"
        d="M-14 -18 Q33 -2 30 39 A49 49 0 0 1 -10 48 Q11 23 -14 -18"
      />
      <path
        fill="#ffc32e"
        d="M-14 -18 Q-49 -17 -45 19 A49 49 0 0 1 -31 -38 Q-35 -28 -14 -18"
      />
      <ellipse cx="-14" cy="-18" rx="10" ry="8" fill="white" />
      <circle r="49" fill="url(#ball-light)" />
      <ellipse
        cx="-23"
        cy="-32"
        rx="10"
        ry="4"
        fill="white"
        opacity=".82"
        transform="rotate(-36 -23 -32)"
      />
    </g>
  );
}

function Bubbles() {
  return (
    <>
      <defs>
        <radialGradient id="soap">
          <stop stopColor="#92f7ff" stopOpacity=".08" />
          <stop offset=".69" stopColor="#94edff" stopOpacity=".26" />
          <stop offset=".87" stopColor="#ccabff" stopOpacity=".55" />
          <stop offset="1" stopColor="#afffff" stopOpacity=".9" />
        </radialGradient>
      </defs>
      <g data-prop="wand" strokeLinecap="round">
        <path stroke="#dc3e71" strokeWidth="11" d="M0 28V91" />
        <path stroke="#ff96ac" strokeWidth="5" d="M-2 30V87" />
        <circle r="30" stroke="#ffe45d" strokeWidth="8" fill="url(#soap)" />
        <path
          stroke="#fffbd3"
          strokeWidth="3"
          d="M-27 0Q-25 -25 0 -27"
          fill="none"
        />
      </g>
      {Array.from({ length: 22 }, (_, i) => (
        <g key={i} data-prop="bubble">
          <circle r="48" fill="url(#soap)" stroke="white" strokeWidth="2" />
          <path
            d="M-35 -14 Q-29 -31 -11 -35"
            stroke="white"
            strokeWidth="8"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M10 40 Q30 35 37 17"
            stroke="#fff59a"
            strokeWidth="5"
            fill="none"
            strokeLinecap="round"
          />
          <circle r="4" cx="-37" fill="white" />
        </g>
      ))}
    </>
  );
}

function BalloonDrop() {
  return (
    <>
      <defs>
        <radialGradient id="balloon-shine" cx=".32" cy=".24" r=".8">
          <stop stopColor="white" stopOpacity=".62" />
          <stop offset=".56" stopColor="white" stopOpacity="0" />
          <stop offset="1" stopColor="#122052" stopOpacity=".38" />
        </radialGradient>
      </defs>
      {Array.from({ length: 20 }, (_, i) => (
        <g data-prop="balloon" key={i} fill={palette[i % 5]}>
          <path d="M0 38L-6 48H6Z" />
          <ellipse rx="36" ry="41" />
          <ellipse rx="36" ry="41" fill="url(#balloon-shine)" />
          <path
            d="M-24 -12Q-22 -23 -12 -27"
            fill="none"
            stroke="white"
            strokeWidth="5"
            strokeLinecap="round"
          />
        </g>
      ))}
    </>
  );
}

function CruiseDuck() {
  return (
    <g data-prop="duck">
      <ellipse cy="32" rx="39" ry="6" fill="#47280c55" />
      <path
        d="M-40 -9Q-23 2 -14 -6C6 -26 46 -5 35 16C23 41 -49 43 -40 -9Z"
        fill="#ffcf21"
        stroke="#ce7817"
        strokeWidth="2"
      />
      <circle
        cx="13"
        cy="-14"
        r="24"
        fill="#ffdf37"
        stroke="#dc8d14"
        strokeWidth="2"
      />
      <path d="M-27 4Q-2 -6 6 9Q-13 26 -27 4" fill="#ffb20d" />
      <path
        d="M30 -12Q40 -7 48 -11Q48 4 31 0Z"
        fill="#ff7129"
        stroke="#d45020"
        strokeWidth="2"
      />
      <circle cx="20" cy="-17" r="5" fill="#192745" />
      <circle cx="22" cy="-19" r="1.8" fill="white" />
      <g transform="rotate(-13 8 -34)">
        <path
          d="M-9 -32L-15 -46Q7 -40 29 -46L24 -32Z"
          fill="white"
          stroke="#274268"
          strokeWidth="2"
        />
        <rect x="-10" y="-35" width="35" height="6" rx="3" fill="#284993" />
      </g>
    </g>
  );
}

function Music() {
  return (
    <>
      <g data-prop="mic" stroke="#1a254d" strokeWidth="3">
        <path d="M0 40V114" strokeWidth="10" />
        <ellipse cy="115" rx="38" ry="8" fill="#364780" />
        <path d="M-15 0H15L9 52Q0 58 -9 52Z" fill="#364780" />
        <rect x="-5" y="15" width="10" height="16" rx="4" fill={coral} />
        <rect x="-27" y="-50" width="54" height="58" rx="22" fill="#f6c462" />
        <path
          d="M-16 -35H16M-19 -24H19M-19 -13H19M-15 -2H15"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <path
          d="M-23 -28Q-21 -44 -8 -45"
          stroke="#fff7cc"
          fill="none"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </g>
      {Array.from({ length: 10 }, (_, i) => (
        <g key={i} data-prop="note">
          <path
            fill={palette[i % 5]}
            stroke="#332448"
            strokeWidth="4"
            d="M-14 15V-38L37 -48V22 C37 48 0 49 0 31Q0 13 24 16V-24L-1 -19V26C-1 53 -41 55 -41 33Q-41 15 -14 15Z"
          />
        </g>
      ))}
    </>
  );
}

function Photo({ character }: { character: CharacterId }) {
  return (
    <>
      <g data-prop="camera">
        <rect
          x="-48"
          y="-35"
          width="96"
          height="74"
          rx="13"
          fill="#153253"
          stroke="#fff1ba"
          strokeWidth="3"
        />
        <path fill={coral} d="M-48 0H48V26Q48 38 35 38H-35Q-48 38 -48 26Z" />
        <rect x="-40" y="-44" width="26" height="10" rx="5" fill={coral} />
        <rect x="18" y="-29" width="22" height="12" rx="3" fill="#fff4dc" />
        <circle cy="4" r="26" fill="#88c1dc" stroke="white" strokeWidth="4" />
        <circle cy="4" r="19" fill="#13284e" />
        <circle cx="-6" cy="-2" r="6" fill="white" />
        <circle cx="7" cy="11" r="4" fill="#92fafa" />
      </g>
      <g data-prop="flash">
        <path
          d="M0 -50L6 -10L33 -34L10 -5L50 0L10 5L33 34L5 12L0 50L-5 12L-33 34L-10 6L-50 0L-10 -5L-33 -34L-6 -10Z"
          fill="white"
        />
      </g>
      <g data-prop="print">
        <rect
          x="-46"
          y="-54"
          width="92"
          height="108"
          rx="4"
          fill="#fffdf4"
          stroke="#c4bda9"
        />
        <rect x="-40" y="-48" width="80" height="80" fill="#78e6f2" />
        <svg
          x="-40"
          y="-48"
          width="80"
          height="80"
          viewBox="384 0 384 384"
          overflow="hidden"
        >
          <image
            href={import.meta.env.BASE_URL + "characters/" + character + ".png"}
            width="768"
            height="768"
          />
        </svg>
        <path fill={coral} d="M0 39C-6 32 -14 41 0 50C14 41 6 32 0 39" />
      </g>
    </>
  );
}

function Fireworks() {
  return [gold, "#ff91c2", aqua].map((color, index) => (
    <g key={index} data-prop="firework">
      {Array.from({ length: 18 }, (_, i) => (
        <g key={i} transform={`rotate(${i * 20}) scale(${i % 2 ? 0.72 : 1})`}>
          <path
            d="M0 -24V-44"
            stroke={color}
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <circle cy="-47" r="2" fill="#fff" />
          <circle cy="-15" r="1.4" fill="white" />
        </g>
      ))}
    </g>
  ));
}

/** A little porter who gets lost on the way to the cabins. */
function Stowaway() {
  return (
    <g data-prop="porter" strokeLinecap="round" strokeLinejoin="round">
      <ellipse cy="35" rx="46" ry="5" fill="#352239" opacity=".25" />
      {[-1, 1].map((side) => (
        <g key={side} transform={`scale(${side} 1)`}>
          <g data-prop="legs" stroke="#dc4133" strokeWidth="6" fill="none">
            <path d="M12 16Q36 8 42 24M9 17Q29 16 31 32M5 19Q18 20 18 34" />
          </g>
          <g data-prop="claw">
            <path
              d="M21 15Q41 14 46 -4"
              stroke="#b83a27"
              fill="none"
              strokeWidth="7"
            />
            <path
              fill="#ff5d42"
              stroke="#a12f2b"
              strokeWidth="2"
              d="M44 2Q25 -5 37 -23L45 -12L53 -23Q66 -2 44 2Z"
            />
            <path d="M51 -5L54 -10" stroke="#ffcb86" strokeWidth="3" />
          </g>
        </g>
      ))}
      <rect
        x="-10"
        y="-55"
        width="20"
        height="12"
        rx="4"
        stroke="#653934"
        strokeWidth="5"
        fill="none"
      />
      <rect
        x="-33"
        y="-48"
        width="66"
        height="44"
        rx="7"
        fill="#15639b"
        stroke="#082d59"
        strokeWidth="2"
      />
      <path d="M-30 -33H30" stroke="#88d8ed" strokeWidth="2" />
      <path d="M-21 -47V-9M21 -47V-9" stroke="#fdaf49" strokeWidth="6" />
      <circle cy="-30" r="12" fill="#fff5c4" />
      <path
        d="M0 -35V-22M-7 -28Q0 -17 7 -28M-4 -31H4"
        stroke="#143863"
        strokeWidth="2.5"
        fill="none"
      />
      <ellipse
        cy="10"
        rx="30"
        ry="18"
        fill="#ff6b43"
        stroke="#ab3423"
        strokeWidth="2"
      />
      <path d="M-8 16Q0 25 8 16" stroke="#692822" strokeWidth="3" fill="none" />
      {[-13, 13].map((cx) => (
        <g key={cx}>
          <circle
            cx={cx}
            r="11"
            fill="white"
            stroke="#ff7547"
            strokeWidth="3"
          />
          <circle cx={cx + 2} r="6" fill="#262044" />
          <circle cx={cx + 4} cy="-2" r="2" fill="white" />
        </g>
      ))}
    </g>
  );
}

export function StageArtwork({
  activity,
  character,
}: {
  activity: Activity;
  character: CharacterId;
}) {
  switch (activity) {
    case "stowaway":
      return <Stowaway />;
    case "volley":
      return <BeachBall />;
    case "bubbles":
      return <Bubbles />;
    case "duck":
      return <CruiseDuck />;
    case "balloons":
      return <BalloonDrop />;
    case "song":
      return <Music />;
    case "fireworks":
      return <Fireworks />;
    case "photo":
      return <Photo character={character} />;
    default: {
      const { Artwork } = deckShows[activity];
      return <Artwork />;
    }
  }
}
