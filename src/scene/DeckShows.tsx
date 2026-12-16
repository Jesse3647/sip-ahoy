import type { Choreography } from "./choreography";

const colors = ["#168dd9", "#ef4762", "#a05edc", "#24baa0", "#ff9735"];
const sparkle = "M0 -50 Q6 -6 42 0 Q6 6 0 50 Q-6 6 -42 0 Q-6 -6 0 -50";

function wave({
  cast,
  play,
  props,
  width,
  height,
  unit,
  pose,
  gesture,
  jump,
}: Choreography) {
  props("flag").forEach((flag, i) => {
    const x = (width * (i + 0.5)) / 10,
      y = height * (0.12 + 0.1 * Math.sin((Math.PI * i) / 9));
    play(
      flag,
      i * 100,
      8050,
      Array.from({ length: 17 }, (_, n) => ({
        ...pose(
          x,
          n === 0 || n === 16
            ? -unit * 0.24
            : y + Math.sin(n * 1.6) * unit * 0.024,
          width * 0.1,
          Math.cos(n * 1.6) * 6,
        ),
        easing: "ease-in-out",
      })),
    );
  });
  cast.forEach((sailor, i) => {
    const delay = i * 360;
    for (const side of ["left", "right"] as const) {
      const start = (side === "left" ? 380 : 2800) + delay;
      const tilt = side === "left" ? 1 : -1;
      gesture(
        sailor,
        side,
        start,
        2200,
        [0, 1, 2, 3, 3, 2, 2, 3, 3, 2, 2, 3, 3, 2, 1, 0],
      );
      // Shift weight away from the waving side, settling between strokes.
      play(
        sailor.actor,
        start,
        2200,
        [0, 4, 1, 4, 1, 4, 0].map((angle) => ({
          transform: `rotate(${angle * tilt}deg)`,
          easing: "ease-in-out",
        })),
      );
    }
    jump(sailor, 5550 + delay, 5);
    jump(sailor, 8200 - delay, -5);
  });
}
function Flags() {
  return Array.from({ length: 10 }, (_, i) => (
    <g data-prop="flag" key={i}>
      <path d="M-53 0H53" stroke="#fff5cb" strokeWidth="5" />
      <path
        d="M-41 2H41L0 99Z"
        fill={colors[i % 5]}
        stroke="white"
        strokeWidth="3"
      />
      {i % 2 === 0 ? (
        <circle cy="32" r="15" fill="white" />
      ) : (
        <path d="M-30 27H30L21 50H-21Z" fill="#fffce4" />
      )}
    </g>
  ));
}

function confettiShower({
  cast,
  props,
  play,
  width,
  height,
  unit,
  pose,
  cheer,
  jump,
}: Choreography) {
  const pieces = props("confetti");
  pieces.forEach((piece, i) => {
    const x = (width * (((i * 29) % pieces.length) + 0.5)) / pieces.length;
    const size = unit * (0.032 + (i % 4) * 0.006);
    const turns = (i % 2 ? 1 : -1) * (1 + (i % 3) / 2);
    const frames = Array.from({ length: 25 }, (_, n) => {
      const t = n / 24;
      const angle = i + turns * 2 * Math.PI * t;
      const px = x + unit * 0.065 * Math.sin(angle);
      const py = -size + (height + 2 * size) * t;
      // Turn the paper edge-on as it tumbles through the air.
      const frame = pose(px, py, size, i * 47 + turns * 360 * t);
      frame.transform += ` scaleX(${0.16 + 0.84 * Math.abs(Math.cos(angle))})`;
      return frame;
    });
    play(piece, i * 85, 3200 + (i % 5) * 270, frames);
  });
  cast.forEach((sailor, i) => {
    jump(sailor, 1400 + i * 480, -5);
    cheer(sailor, 3250 + i * 490, 1800);
    jump(sailor, 7600 - i * 470, 6);
  });
}
function Confetti() {
  return Array.from({ length: 67 }, (_, i) => (
    <g key={i} data-prop="confetti">
      <rect
        x="-24"
        y="-50"
        width="48"
        height="100"
        rx="7"
        fill={i % 6 === 0 ? "#ffe04c" : colors[i % colors.length]}
        stroke="#fff"
        strokeOpacity=".5"
        strokeWidth="4"
      />
    </g>
  ));
}

function buildCastle({
  cast,
  play,
  pose,
  props,
  gesture,
  unit,
  width,
  height,
  jump,
}: Choreography) {
  const ground = height * 0.976;
  props("tower").forEach((tower, i) => {
    const x = width / 2 + [-1, 1, 0][i] * unit * 0.112;
    const size = unit * (i === 2 ? 0.25 : 0.177);
    const delay = i * 1900;
    const stand = pose(x, ground, size);
    play(tower, delay, 9250 - delay, [
      pose(x, ground, 0),
      { ...pose(x, ground, size * 1.07), offset: 0.16 },
      { ...stand, offset: 0.2 },
      { ...stand, offset: 0.9 },
      pose(x, height + size * 1.6, size),
    ]);
    gesture(
      cast[i % cast.length],
      i % 2 ? "right" : "left",
      delay + 210,
      1320,
      [0, 1, 2, 3, 2, 1, 1, 2, 1, 0],
    );
  });
  cast.forEach((sailor, i) => jump(sailor, 6450 + 270 * i, 4));
}
function Castle() {
  return [-1, 1, 0].map((side, i) => (
    <g key={i} data-prop="tower">
      {!side && (
        <>
          <path d="M0 -85V-146" stroke="#743f32" strokeWidth="5" />
          <path d="M0 -147L54 -132L0 -114Z" fill="#ff485d" />
        </>
      )}
      <ellipse rx="52" ry="7" fill="#7a422c66" />
      <path
        fill="#f2bd67"
        stroke="#ad642d"
        strokeWidth="3"
        d="M-40 0L-31 -72H31L40 0Z"
      />
      <path
        fill="#ffd994"
        stroke="#b57233"
        strokeWidth="3"
        d="M-40 -64V-96H-25V-82H-9V-96H9V-82H25V-96H40V-64Z"
      />
      <path d="M-29 -54L-35 -9" stroke="#ffdc96" strokeWidth="6" />
      <path fill="#934821" d="M-12 0V-24A12 12 0 0 1 12 -24V0Z" />
      <circle cy="-49" r="8" fill="#934821" />
    </g>
  ));
}

function magic({
  lead,
  cast,
  unit,
  width,
  height,
  play,
  props,
  pose,
  gesture,
  jump,
}: Choreography) {
  const x = width / 2,
    y = height - unit * 0.13,
    size = unit * 0.265;
  const hat = pose(x, y, size);
  play(props("hat")[0], 0, 8990, [
    pose(x, height + size, size),
    { ...hat, offset: 0.12 },
    { ...hat, offset: 0.88 },
    pose(x, height + size, size),
  ]);
  for (const [at, scale] of [
    [1600, 0.3],
    [3500, 0.49],
    [5280, 1],
  ]) {
    const start = pose(x, y, size * 0.15);
    const end = pose(x, y - size * (0.14 + 0.3 * scale), size * scale);
    play(
      props("rabbit")[0],
      at,
      scale === 1 ? 2500 : 1090,
      [
        start,
        { ...end, offset: 0.27 },
        pose(x, y - size * (0.14 + 0.29 * scale), size * scale, 9),
        { ...end, offset: 0.82 },
        start,
      ],
      "ease-in-out",
    );
    gesture(
      lead,
      at === 1600 ? "left" : "right",
      at - 640,
      1390,
      [0, 1, 1, 2, 3, 3, 2, 1, 0],
    );
    props("spark").forEach((star, i) => {
      const angle = Math.PI * (0.08 + (0.84 * i) / 6);
      play(star, at + 150, 1180, [
        pose(x, y, 0),
        pose(
          x + Math.cos(angle) * size * 0.86,
          y - Math.sin(angle) * size * 1.2,
          unit * 0.071,
        ),
        pose(
          x + Math.cos(angle) * size * 1.13,
          y - Math.sin(angle) * size * 1.4,
          0,
          65,
        ),
      ]);
    });
  }
  cast.forEach((sailor, i) => jump(sailor, 6630 + i * 160, 4));
}
function TopHat() {
  return (
    <>
      <g data-prop="rabbit" fill="#fff5f1" stroke="#ac798e" strokeWidth="2">
        {[-1, 1].map((n) => (
          <g key={n} transform={`rotate(${n * 12})`}>
            <ellipse cx={n * 12} cy="-37" rx="10" ry="32" />
            <ellipse
              cx={n * 12}
              cy="-37"
              rx="5"
              ry="24"
              fill="#ff9baa"
              stroke="none"
            />
          </g>
        ))}
        <ellipse rx="37" ry="31" />
        <g fill="#312545" stroke="none">
          <circle cx="-16" r="5" />
          <circle cx="16" r="5" />
        </g>
        <path d="M-6 6H6L0 12Z" fill="#ff9bab" />
        <path d="M-11 14Q-6 20 0 13Q6 20 11 14" fill="none" />
      </g>
      <g data-prop="hat" stroke="#15142d" strokeWidth="3">
        <path d="M-37 -16H37L30 37H-30Z" fill="#373354" />
        <path d="M-36 -8H36L34 8H-34Z" fill="#f54264" />
        <rect x="-49" y="-22" width="98" height="12" rx="6" fill="#44416d" />
      </g>
      {Array.from({ length: 7 }, (_, i) => (
        <g key={i} data-prop="spark">
          <path d={sparkle} fill="#ffeb81" stroke="white" strokeWidth="4" />
        </g>
      ))}
    </>
  );
}

function bingo({
  play,
  props,
  width,
  height,
  unit,
  pose,
  jump,
  cast,
}: Choreography) {
  const d = unit * 0.166;
  props("number").forEach((ball, i) => {
    const x = width / 2 + (i - 2) * d * 1.05,
      y = height * 0.265;
    const at = i * 1140;
    const still = pose(x, y, d);
    play(ball, at, 9030 - at, [
      pose(x, -d, d, -150),
      { ...pose(x, y + d * 0.22, d, 6), offset: 0.14, easing: "ease-out" },
      { ...still, offset: 0.2 },
      { ...still, offset: 0.82 },
      pose(x, -d, d, 50),
    ]);
    jump(cast[i % cast.length], at + 1040, 4);
  });
  cast.forEach((sailor, i) => jump(sailor, 6770 + i * 170, -6));
}
function BingoBalls() {
  return ["B", "I", "N", "G", "O"].map((letter, i) => (
    <g key={letter} data-prop="number">
      <circle r="48" fill={colors[i]} stroke="#fff" strokeWidth="3" />
      <path
        d="M-31 -17Q-26 -29 -14 -33"
        stroke="white"
        opacity=".78"
        strokeWidth="5"
        strokeLinecap="round"
        fill="none"
      />
      <text
        textAnchor="middle"
        y="19"
        fill="white"
        fontSize="55"
        fontWeight="900"
      >
        {letter}
      </text>
    </g>
  ));
}

const anchor =
  "M0 -21A12 12 0 1 1 .1 -21V47M-20 -12H20M-39 11Q-34 43 0 47Q34 43 39 11M-47 22L-39 11L-27 23M27 23L39 11L47 22";
function constellation({
  play,
  props,
  unit,
  width,
  height,
  pose,
  cast,
  gesture,
  cheer,
}: Choreography) {
  const size = unit * 0.31;
  const sky = pose(width * 0.5, height * 0.18, size);
  play(props("constellation")[0], 0, 8850, [
    sky,
    { ...sky, offset: 0.85 },
    { ...sky, opacity: 0 },
  ]);
  play(props("trace")[0], 0, 8760, [
    { strokeDashoffset: "100" },
    { strokeDashoffset: "0", offset: 0.59 },
    { strokeDashoffset: "0" },
  ]);
  props("star").forEach((star, i) =>
    play(star, 200 + i * 325, 7920 - i * 325, [
      pose(0, 0, 0),
      { ...pose(0, 0, 24), offset: 0.16 },
      pose(0, 0, 13),
      pose(0, 0, 22),
      pose(0, 0, 0),
    ]),
  );
  cast.forEach((sailor, i) => {
    gesture(
      sailor,
      sailor.x > width / 2 ? "left" : "right",
      650 + i * 270,
      4030,
      [0, 1, 2, 2, 3, 2, 2, 3, 3, 2, 2, 1, 0],
    );
    cheer(sailor, 6160 + i * 220, 920);
  });
}
function NightSky() {
  return (
    <g data-prop="constellation">
      <path
        data-prop="trace"
        strokeDasharray="100"
        strokeDashoffset="100"
        pathLength="100"
        d={anchor}
        fill="none"
        strokeWidth="2.5"
        stroke="#fee8a2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {[
        [0, -21],
        [-12, -33],
        [0, -45],
        [12, -33],
        [0, -12],
        [0, 11],
        [0, 47],
        [-20, -12],
        [20, -12],
        [-39, 11],
        [-26, 36],
        [26, 36],
        [39, 11],
      ].map(([x, y], i) => (
        <g transform={`translate(${x} ${y})`} key={i}>
          <g data-prop="star" opacity="0">
            <path fill="#fffbd1" d={sparkle} />
          </g>
        </g>
      ))}
    </g>
  );
}

export const deckShows = {
  wave: { Artwork: Flags, perform: wave },
  confetti: { Artwork: Confetti, perform: confettiShower },
  magic: { Artwork: TopHat, perform: magic },
  castle: { Artwork: Castle, perform: buildCastle },
  bingo: { Artwork: BingoBalls, perform: bingo },
  stars: { Artwork: NightSky, perform: constellation },
};
