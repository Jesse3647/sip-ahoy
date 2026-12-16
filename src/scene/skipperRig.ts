import {
  chain,
  edge,
  expression,
  fillSmile,
  ribbon,
  tiltHead,
  type Bone,
  type Context,
  type Joint,
  type Pose,
} from "./rig";
import type { CharacterMood } from "../characters";

// Local rotations in degrees. The wrist rolls inward as the tip uncurls.
const bones: Bone[] = [
  // length, rest angle, raised angle, end radius
  [40, 26, -10, 24],
  [32, -18, -22, 22],
  [29, -28, -18, 21],
  [24, -36, -16, 19],
  [20, -43, -24, 16],
  [16, -45, -41, 13],
  [11, -43, -47, 11],
];

export function tentacle(pose: Pose, side: "left" | "right", idle: number) {
  return chain(bones, 26, pose, side, idle);
}

// Skin the chain with a ribbon of quadratic curves. Each successive stripe
// narrows the lit side of the ribbon; the suction cups follow its outer edge.
const shades = Array.from({ length: 18 }, (_, i) => {
  const t = i / 18;
  return {
    outer: 1 - t * 1.24,
    inner: -1 + t * 0.76,
    color: `rgb(${Math.min(255, 180 + 146 * t)} ${57 + 91 * t} ${8 + 48 * t})`,
  };
});

function drawArm(ctx: Context, joints: Joint[]) {
  for (const { outer, inner, color } of shades) {
    ribbon(ctx, joints, outer, inner);
    ctx.fillStyle = color;
    ctx.fill();
  }
  for (const joint of joints.slice(1, 5)) {
    const { x, y } = edge(joint, 0.55);
    ctx.beginPath();
    ctx.ellipse(
      x,
      y,
      joint.radius * 0.38,
      joint.radius * 0.23,
      joint.angle,
      0,
      2 * Math.PI,
    );
    ctx.fillStyle = "#ffc38b";
    ctx.fill();
  }
}

// Separate the head along the neckerchief so the feet stay planted.
const base = "M0 221L102 230L147 241H235L283 231L384 221V384H0Z";
const head = "M0 0H384V228H277L266 250L231 263H155L114 251L110 230H0Z";

function smile(ctx: Context, amount: number) {
  if (amount <= 0) return;
  ctx.save();
  ctx.translate(206, 199);
  ctx.rotate(-0.06);
  const w = 21 + amount * 6;
  const depth = 10 + amount * 28;
  ctx.beginPath();
  ctx.moveTo(-w, -amount * 5);
  ctx.quadraticCurveTo(0, 19 - amount * 9, w, -amount * 5);
  ctx.bezierCurveTo(
    w * 0.7,
    depth * 1.33,
    -w * 0.7,
    depth * 1.33,
    -w,
    -amount * 5,
  );
  fillSmile(ctx, depth, w * 0.68, amount * 14, [
    "#50120b",
    "#b73522",
    "#ef6962",
  ]);
  ctx.restore();
}

export function createSkipper(ctx: Context, sheet: HTMLImageElement) {
  const bodyMask = new Path2D(base);
  // The winking portrait's right tentacle sits higher. Leave it with the
  // base and exclude its drawn emphasis marks from the moving head.
  const winkBase = new Path2D("M0 224L110 225L157 245H222L273 219H384V384H0Z");
  const winkHead = new Path2D(
    "M0 0H263V99L272 115L284 154V216L272 221L265 247L224 265H159L112 253L110 226H0Z",
  );
  const headMask = new Path2D(head);
  return (pose: Pose, mood: CharacterMood, time: number) => {
    ctx.clearRect(0, 0, 384, 384);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(192 + side * 47, 252);
      ctx.scale(side, 1);
      const idle = 1.6 * Math.sin(time * 0.002 + side);
      drawArm(ctx, tentacle(pose, side === -1 ? "left" : "right", idle));
      ctx.restore();
    }

    const { tilt, open } = expression(pose, mood, time);
    ctx.save();
    const wink = mood === "merry";
    const y = wink ? -384 : 0;
    ctx.clip(wink ? winkBase : bodyMask);
    ctx.drawImage(sheet, 0, y);
    ctx.restore();
    ctx.save();
    tiltHead(ctx, "skipper", tilt);
    ctx.clip(wink ? winkHead : headMask);
    ctx.drawImage(sheet, 0, y);
    smile(ctx, open);
    ctx.restore();
    return tilt;
  };
}
