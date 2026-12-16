import type { CharacterMood } from "../characters";

// Coordinates in Skipper's original 384px portrait. Both arms are solved
// outwards from the shoulder in local space, then mirrored at draw time.
const rad = Math.PI / 180;
export type Pose = {
  left: number;
  right: number;
  cheer: number;
  hello: number;
};

function smooth(t: number) {
  const u = Math.min(1, Math.max(0, t));
  return u * u * (3 - 2 * u);
}

// The shoulder leads. Successive joints follow later, but catch up before
// the gesture ends so returning to idle never snaps the tip back into place.
function reach(t: number, joint: number, cheer: boolean) {
  const delay = joint * 0.09;
  const lift = smooth((t - delay) / 0.23);
  const lower = smooth((1 - t) / (0.31 - delay));
  const stroke = cheer ? 0 : Math.sin((t - delay - 0.24) * Math.PI * 4);
  return lift * lower * (1 - (0.2 + 0.23 * joint) * stroke * stroke);
}

type Joint = { x: number; y: number; angle: number; radius: number };

// Local rotations in degrees. The wrist rolls inward as the tip uncurls.
const bones = [
  // length, rest angle, raised angle, end radius
  [40, 26, -10, 24],
  [32, -18, -22, 22],
  [29, -28, -18, 21],
  [24, -36, -16, 19],
  [20, -43, -24, 16],
  [16, -45, -41, 13],
  [11, -43, -47, 11],
];

function extension(pose: Pose, side: "left" | "right", weight: number) {
  return Math.max(
    reach(pose[side], weight, false),
    reach(pose.cheer, weight, true),
    side === "right" ? reach(pose.hello, weight, false) : 0,
  );
}

export function tentacle(pose: Pose, side: "left" | "right", idle: number) {
  const joints: Joint[] = [{ x: 0, y: 0, angle: 0, radius: 26 }];
  let angle = 0;
  bones.forEach(([length, rest, raised, radius], i) => {
    const parent = joints[i];
    const weight = i / (bones.length - 1);
    const amount = extension(pose, side, weight);
    angle += (rest + amount * (raised - rest) + idle * (1 - amount)) * rad;
    // Average the two bone normals at a joint so the skin bends continuously.
    parent.angle = i ? (parent.angle + angle) / 2 : angle;
    joints.push({
      x: parent.x + Math.cos(angle) * length,
      y: parent.y + Math.sin(angle) * length,
      angle,
      radius,
    });
  });
  return joints;
}

type Context = CanvasRenderingContext2D;

function edge(joint: Joint, offset: number) {
  const { x, y, angle, radius } = joint;
  return {
    x: x - Math.sin(angle) * radius * offset,
    y: y + Math.cos(angle) * radius * offset,
  };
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

function trace(ctx: Context, joints: Joint[], width: number) {
  let prev = edge(joints[0], width);
  ctx.lineTo(prev.x, prev.y);
  for (let i = 1; i < joints.length; i++) {
    const next = edge(joints[i], width);
    ctx.quadraticCurveTo(
      prev.x,
      prev.y,
      (prev.x + next.x) / 2,
      (prev.y + next.y) / 2,
    );
    prev = next;
  }
  ctx.lineTo(prev.x, prev.y);
}

function drawArm(ctx: Context, joints: Joint[]) {
  const reverse = [...joints].reverse();
  const tip = reverse[0];
  for (const { outer, inner, color } of shades) {
    ctx.beginPath();
    trace(ctx, joints, outer);
    const center = edge(tip, (outer + inner) / 2);
    ctx.arc(
      center.x,
      center.y,
      (tip.radius * (outer - inner)) / 2,
      tip.angle + Math.PI / 2,
      tip.angle - Math.PI / 2,
      true,
    );
    trace(ctx, reverse, inner);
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
  const shade = ctx.createLinearGradient(0, 0, 0, depth);
  shade.addColorStop(0, "#50120b");
  shade.addColorStop(1, "#b73522");
  ctx.fillStyle = shade;
  ctx.fill();
  ctx.clip();
  ctx.beginPath();
  ctx.ellipse(0, depth, w * 0.68, amount * 14, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#ef6962";
  ctx.fill();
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

    const a = extension(pose, "left", 0.5),
      b = extension(pose, "right", 0.5);
    const joy = Math.max(a, b);
    const tilt = 4 * (a - b) + 1.2 * Math.sin(time * 0.0016);
    ctx.save();
    const wink = mood === "merry";
    const y = wink ? -384 : 0;
    ctx.clip(wink ? winkBase : bodyMask);
    ctx.drawImage(sheet, 0, y);
    ctx.restore();
    ctx.save();
    ctx.translate(192, 246);
    ctx.rotate(tilt * rad);
    ctx.translate(-192, -246);
    ctx.clip(wink ? winkHead : headMask);
    ctx.drawImage(sheet, 0, y);
    if (mood !== "merry")
      smile(ctx, mood === "cheerful" ? 0.7 + joy * 0.3 : joy);
    ctx.restore();
    return tilt;
  };
}
