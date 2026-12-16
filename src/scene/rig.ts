import type { CharacterId, CharacterMood } from "../characters";

export type Context = CanvasRenderingContext2D;

// The canvas head and the overlaid eyelids turn around the same neck joint
// in the original 384px portrait, even when the sailor is scaled down.
export const pivots: Record<CharacterId, [number, number]> = {
  skipper: [192, 246],
  pip: [195, 221],
  sunny: [196, 212],
  finn: [192, 193],
  clawdia: [193, 237],
  pearl: [201, 165],
};

export function tiltHead(ctx: Context, id: CharacterId, degrees: number) {
  const [x, y] = pivots[id];
  ctx.translate(x, y);
  ctx.rotate(degrees * rad);
  ctx.translate(-x, -y);
}

export const rad = Math.PI / 180;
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
  if (t <= 0 || t >= 1) return 0;
  const delay = joint * 0.09;
  const lift = smooth((t - delay) / 0.23);
  const lower = smooth((1 - t) / (0.31 - delay));
  const stroke = cheer ? 0 : Math.sin((t - delay - 0.24) * Math.PI * 4);
  return lift * lower * (1 - (0.2 + 0.23 * joint) * stroke * stroke);
}

export function extension(pose: Pose, side: "left" | "right", weight: number) {
  return Math.max(
    reach(pose[side], weight, false),
    reach(pose.cheer, weight, true),
    side === "right" ? reach(pose.hello, weight, false) : 0,
  );
}

// A wave tips the head toward the opposite shoulder. A two-sided cheer
// opens the smile without tipping the head. The wink already has a smile.
export function expression(pose: Pose, mood: CharacterMood, time: number) {
  const left = extension(pose, "left", 0.5);
  const right = extension(pose, "right", 0.5);
  const joy = Math.max(left, right);
  return {
    tilt: 1.2 * Math.sin(time * 0.0016) + 4 * (left - right),
    open: mood === "merry" ? 0 : mood === "cheerful" ? 0.7 + joy * 0.3 : joy,
  };
}

// Each sailor draws their own lip contour before filling the mouth.
export function fillSmile(
  ctx: Context,
  depth: number,
  tongueWidth: number,
  tongueHeight: number,
  colors: [string, string, string],
) {
  const shade = ctx.createLinearGradient(0, 0, 0, depth);
  shade.addColorStop(0, colors[0]);
  shade.addColorStop(1, colors[1]);
  ctx.fillStyle = shade;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.beginPath();
  ctx.ellipse(0, depth, tongueWidth, tongueHeight, 0, 0, Math.PI * 2);
  ctx.fillStyle = colors[2];
  ctx.fill();
  ctx.restore();
}

export type Joint = { x: number; y: number; angle: number; radius: number };

// Length, local angle at rest and at full reach (degrees), radius at the end.
export type Bone = [number, number, number, number];

export function chain(
  bones: Bone[],
  rootRadius: number,
  pose: Pose,
  side: "left" | "right",
  idle: number,
) {
  const joints: Joint[] = [{ x: 0, y: 0, angle: 0, radius: rootRadius }];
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

export function edge(joint: Joint, offset: number) {
  const { x, y, angle, radius } = joint;
  return {
    x: x - Math.sin(angle) * radius * offset,
    y: y + Math.cos(angle) * radius * offset,
  };
}

function trace(ctx: Context, joints: Joint[], width: number, step: 1 | -1) {
  const start = step === 1 ? 0 : joints.length - 1;
  let prev = edge(joints[start], width);
  ctx.lineTo(prev.x, prev.y);
  for (let i = start + step; i >= 0 && i < joints.length; i += step) {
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

// Round the tip and come back along the inner edge. Leave the shoulder
// open so a character can hide it behind the body or add a rounded cap.
export function ribbon(ctx: Context, joints: Joint[], outer = 1, inner = -1) {
  const tip = joints[joints.length - 1];
  ctx.beginPath();
  trace(ctx, joints, outer, 1);
  const center = edge(tip, (outer + inner) / 2);
  ctx.arc(
    center.x,
    center.y,
    (tip.radius * (outer - inner)) / 2,
    tip.angle + Math.PI / 2,
    tip.angle - Math.PI / 2,
    true,
  );
  trace(ctx, joints, inner, -1);
}
