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
    gesture(
      sailor,
      "left",
      380 + delay,
      2200,
      [0, 0.95, 0.55, 1, 0.55, 0.96, 0],
    );
    gesture(
      sailor,
      "right",
      2800 + delay,
      2200,
      [0, 0.85, 0.49, 1, 0.53, 0.95, 0],
    );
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

function fountain({
  props,
  play,
  cast,
  jump,
  gesture,
  width,
  height,
  unit,
  pose,
}: Choreography) {
  for (let round = 0; round < 4; round++) {
    const start = round * 2120;
    props("spray").forEach((jet, i) => {
      const reverse = i % 2,
        line = jet.firstElementChild!;
      const tall = (Math.floor(i / 2) + round) % 3;
      const w = width * (0.32 + 0.08 * tall),
        h = height * (0.4 + tall * 0.114);
      const x = reverse ? width * 0.96 : width * 0.04;
      const transform = `translate(${x}px,${height * 0.79}px) scale(${((reverse ? -1 : 1) * w) / 100},${h / 100})`;
      const at = start + i * 80;
      play(jet, at, 1590, [
        { transform, opacity: 1 },
        { transform, opacity: 1 },
      ]);
      play(line, at, 1590, [
        { strokeDashoffset: "100" },
        { strokeDashoffset: "0" },
        { strokeDashoffset: "-100" },
      ]);
      const drop = jet.lastElementChild!;
      play(
        drop,
        at + 300,
        1060,
        Array.from({ length: 17 }, (_, n) => {
          const t = n / 16;
          return pose(
            100 * t,
            -420 * t * (1 - t),
            unit * 0.06,
            0,
            Math.sin(t * Math.PI),
          );
        }),
      );
    });
    cast.forEach((sailor, i) => {
      if (round === 3) jump(sailor, start + 820 + i * 160, -4);
      else
        gesture(
          sailor,
          (round + i) % 2 ? "left" : "right",
          start + 130 + i * 105,
          1450,
          [0, 0.42, 0.98, 0.42, 0],
        );
    });
  }
}
function Jets() {
  return Array.from({ length: 6 }, (_, i) => (
    <g key={i} data-prop="spray">
      <g strokeDasharray="100 100" fill="none" strokeLinecap="round">
        <path
          pathLength="100"
          d="M0 0Q50 -200 100 0"
          stroke="#19cbf3"
          strokeWidth="6"
        />
        <path
          pathLength="100"
          d="M0 0Q50 -200 100 0"
          stroke="#eaffff"
          strokeWidth="2"
        />
      </g>
      <g fill="#eaffff">
        <circle r="23" />
        <circle cx="50" cy="-38" r="13" />
        <circle cx="-45" cy="-24" r="11" />
      </g>
    </g>
  ));
}

function spotDolphins({
  play,
  props,
  pose,
  width,
  height,
  unit,
  cast,
  gesture,
  jump,
}: Choreography) {
  const sea = height * 0.37;
  props("dolphin").forEach((animal, i) => {
    const x = width * (0.07 + i * 0.16),
      at = 450 + 1740 * i;
    const arc = height * (i % 2 ? 0.21 : 0.15);
    play(
      animal,
      at,
      1390,
      Array.from({ length: 21 }, (_, n) => {
        const t = n / 20;
        return pose(
          x + t * width * 0.26,
          sea - 4 * t * (1 - t) * arc,
          unit * (i % 2 ? 0.17 : 0.13),
          -60 + 120 * t,
          Math.min(1, 10 * t, 10 * (1 - t)),
        );
      }),
    );
    props("foam")
      .slice(2 * i, 2 * i + 2)
      .forEach((foam, k) => {
        const px = x + k * width * 0.26;
        play(foam, at + 1230 * k, 690, [
          pose(px, sea, 0),
          pose(px, sea, unit * 0.17),
          pose(px, sea, unit * 0.22, 0, 0),
        ]);
      });
    const watcher = cast[i % cast.length];
    gesture(watcher, i < 2 ? "left" : "right", at, 1340, [0, 1, 0.62, 1, 0]);
  });
  cast.forEach((sailor, i) => jump(sailor, 7740 + i * 135, 4));
}
function Dolphins() {
  return (
    <>
      {Array.from({ length: 4 }, (_, i) => (
        <g key={i} data-prop="dolphin">
          <path
            fill="#4ba5d2"
            stroke="#103f72"
            strokeWidth="2"
            d="M-38 9Q-30 -14 -13 -18L-20 -32Q-7 -31 1 -20Q25 -24 34 -9L49 -6Q54 0 34 3Q19 13 1 6L-6 17L-15 4Q-24 4 -32 14L-34 27L-41 17L-55 18Z"
          />
          <path fill="#ddfbff" d="M-7 0Q15 6 37 -1Q23 11 1 5Z" />
          <circle cx="24" cy="-8" r="3" fill="#122955" />
        </g>
      ))}
      {Array.from({ length: 8 }, (_, i) => (
        <g key={i} data-prop="foam" fill="#d4faff">
          <ellipse rx="42" ry="6" />
          <path d="M-14 0L-37 -28L-9 -12L-6 -40L5 -10L36 -26L14 0Z" />
          <circle cx="23" cy="-35" r="5" />
        </g>
      ))}
    </>
  );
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
      [0, 0.97, 0.12, 0.7, 0],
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
      [0, 0.4, 0.96, 0.66, 0],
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
      [0, 0.77, 0.52, 1, 0.6, 0],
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
  splash: { Artwork: Jets, perform: fountain },
  magic: { Artwork: TopHat, perform: magic },
  dolphins: { Artwork: Dolphins, perform: spotDolphins },
  castle: { Artwork: Castle, perform: buildCastle },
  bingo: { Artwork: BingoBalls, perform: bingo },
  stars: { Artwork: NightSky, perform: constellation },
};
