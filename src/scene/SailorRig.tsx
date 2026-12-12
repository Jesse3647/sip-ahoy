import { characterUrl } from "../artwork";
import { useId, type CSSProperties } from "react";
import type { CharacterId, CharacterMood } from "../characters";

type Pose = Exclude<CharacterMood, "water">;
type Limb = {
  // Pivot in the 384px source cell. Angles run from resting to raised.
  pivot: [number, number];
  rest: number;
  raised: number;
  outline: string;
};
type Rig = {
  source: Pose;
  left: Limb;
  right: Limb;
  body: Record<Pose, string>;
};

// Trace the existing expression sheet at its native resolution. Keeping the
// shoulders under the torso hides the cuts throughout the range of motion.
const rigs: Record<CharacterId, Rig> = {
  skipper: {
    source: "cheerful",
    left: {
      pivot: [133, 245],
      rest: -62,
      raised: 10,
      outline:
        "M25 138H91L89 181Q85 190 116 218L129 227L139 253L118 275Q58 259 25 195Z",
    },
    right: {
      pivot: [255, 245],
      rest: 62,
      raised: -10,
      outline: "M261 222Q281 208 300 179L286 136H361V216L267 267L247 248Z",
    },
    body: {
      ready: "M0 0H384V384H0Z",
      cheerful:
        "M78 0H275V110L283 147Q292 195 260 222L257 254L267 280L305 258H384V384H0V247L80 260L97 277L103 292L133 258L124 224Q91 202 97 148L75 134Z",
      merry: "M0 0H270L279 180L384 183V384H0Z",
    },
  },
  pip: {
    source: "cheerful",
    left: {
      pivot: [136, 232],
      rest: -91,
      raised: 8,
      outline: "M42 150L95 175Q124 206 145 219L157 249L89 262L33 211Z",
    },
    right: {
      pivot: [266, 231],
      rest: 91,
      raised: -10,
      outline: "M267 211Q286 197 298 173L303 147H354V250L274 254L253 233Z",
    },
    body: {
      ready:
        "M0 0H384V226H271Q265 235 280 275Q284 306 262 318L384 316V384H0V328L114 305Q109 299 115 292Q139 270 145 236L119 229H0Z",
      cheerful:
        "M0 0H384V142L298 155Q289 189 267 207Q266 223 274 250L290 266H384V384H0V267L121 256Q132 230 147 215Q119 204 99 173L95 145H0Z",
      merry:
        "M0 0H384V185L273 193Q270 210 261 222Q293 248 282 294H384V384H0V330L134 315Q138 302 146 287Q155 245 133 223L0 206Z",
    },
  },
  sunny: {
    source: "cheerful",
    left: {
      pivot: [140, 232],
      rest: -99,
      raised: 5,
      outline: "M17 137H75L96 170L140 211L156 234L141 255L99 234L20 202Z",
    },
    right: {
      pivot: [246, 231],
      rest: 99,
      raised: -5,
      outline: "M241 215L291 161L313 129H370V209L247 250L236 237Z",
    },
    body: {
      ready: "M0 0H384V205L249 212Q205 239 130 214H0Z",
      cheerful:
        "M0 0H384V128L291 131Q277 169 238 206L222 229L152 218L102 169L93 149H0Z",
      merry: "M0 0H384V176L258 188Q238 213 190 216L139 215L0 199Z",
    },
  },
  finn: {
    source: "ready",
    left: {
      pivot: [119, 214],
      rest: -12,
      raised: 78,
      outline: "M52 175L108 190L125 193L138 210L117 239L57 266Z",
    },
    right: {
      pivot: [258, 215],
      rest: 12,
      raised: -78,
      outline: "M244 211L261 191L303 182L336 250L285 257L261 238Z",
    },
    body: {
      ready:
        "M0 0H384V177L269 189Q251 211 265 242L226 290H384V384H0V274L118 244Q121 214 123 193L90 183H0Z",
      cheerful:
        "M114 0H303L301 81L269 108L274 162Q247 175 232 198Q192 218 120 192L87 149L97 104Z",
      merry: "M112 0H384V175L255 199Q175 212 137 191Q121 162 100 156Z",
    },
  },
  clawdia: {
    source: "ready",
    left: {
      pivot: [133, 235],
      rest: -52,
      raised: 8,
      outline: "M7 132H102L104 169L111 207L133 233L145 250H16Z",
    },
    right: {
      pivot: [255, 235],
      rest: 52,
      raised: -8,
      outline: "M249 246L264 229L279 210L287 173L309 137H381V245L276 251Z",
    },
    body: {
      ready:
        "M90 0H308L286 173Q291 204 266 230L265 231L264 253H384V384H0V253H124L127 232Q96 202 106 170Z",
      cheerful:
        "M122 0H278L269 138Q297 194 266 222L264 252H384V384H0V253L125 251L127 225Q94 184 111 140L96 86L116 65Z",
      merry:
        "M54 0H252L293 179Q296 207 261 229V254L346 263H384V384H0V254H124L128 232Q113 208 116 177Z",
    },
  },
  pearl: {
    source: "cheerful",
    left: {
      pivot: [170, 205],
      rest: -39,
      raised: 22,
      outline: "M100 178Q121 121 178 202L177 213L106 225Z",
    },
    right: {
      pivot: [242, 201],
      rest: 49,
      raised: -15,
      outline: "M234 189L279 138H320V219L240 209Z",
    },
    body: {
      ready:
        "M0 0H384V179L239 181Q266 237 229 255H384V384H0V253L142 249Q159 215 166 191L0 181Z",
      cheerful:
        "M99 0H277L277 139L236 173Q269 231 223 251H384V384H0V226L154 214L167 195L159 174L113 148L94 129Z",
      merry:
        "M75 0H287L283 153L253 187Q280 247 238 264L303 283H384V384H0V257L160 244L181 191L120 184L64 157Z",
    },
  },
};

const shell =
  "M144 210L156 235L142 255L102 239Q78 256 84 301L0 307V384H384V301L283 292Q291 257 265 238L245 250L237 235L241 211L169 204Z";

export function SailorRig({
  characterId,
  mood,
}: {
  characterId: CharacterId;
  mood: Pose;
}) {
  const id = useId();
  const rig = rigs[characterId];
  function region(name: string, pose: Pose, path: string) {
    const mask = id + name;
    return (
      <>
        <clipPath id={mask}>
          <path d={path} />
        </clipPath>
        <g clipPath={`url(#${mask})`}>
          <use
            href={`#${id}`}
            x={pose === "cheerful" ? -384 : 0}
            y={pose === "merry" ? -384 : 0}
          />
        </g>
      </>
    );
  }
  return (
    <svg
      viewBox="0 0 384 384"
      className="character-portrait"
      aria-hidden="true"
      data-character={characterId}
      data-mood={mood}
    >
      <defs>
        <image
          id={id}
          href={characterUrl(characterId)}
          width="768"
          height="768"
        />
      </defs>
      {characterId === "sunny" && (
        <ellipse cx="184" cy="256" rx="85" ry="55" fill="#f3b632" />
      )}
      {characterId === "finn" && (
        <ellipse cx="190" cy="211" rx="79" ry="42" fill="#5195c5" />
      )}
      {(["left", "right"] as const).map((side) => {
        const { outline, pivot, rest, raised } = rig[side];
        return (
          <g
            key={side}
            data-arm={side}
            data-rest={rest}
            data-raised={raised}
            style={
              {
                transformOrigin: `${pivot[0]}px ${pivot[1]}px`,
                "--rest": `${rest}deg`,
                "--raised": `${raised}deg`,
                "--drift": `${rest + (raised - rest) * 0.065}deg`,
                "--half": `${(raised + rest) / 2}deg`,
              } as CSSProperties
            }
          >
            {region(side, rig.source, outline)}
          </g>
        );
      })}
      {characterId === "finn" &&
        region(
          "tail",
          "ready",
          "M123 192L261 192Q253 208 265 242L225 285H343V384H0V274L118 244Z",
        )}
      {characterId === "sunny" && region("shell", "cheerful", shell)}
      <g data-pose={mood}>{region(mood, mood, rig.body[mood])}</g>
      {mood === "ready" && (
        <g data-pose="cheerful" opacity="0">
          {region("smile", "cheerful", rig.body.cheerful)}
        </g>
      )}
    </svg>
  );
}
