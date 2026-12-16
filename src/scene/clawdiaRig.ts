import type { CharacterMood } from "../characters";
import {
  chain,
  edge,
  expression,
  fillSmile,
  extension,
  rad,
  ribbon,
  tiltHead,
  type Bone,
  type Context,
  type Pose,
} from "./rig";

// Shoulder, forearm and short wrist. The elbow straightens during a lift
// and the two pincer halves hinge independently of the arm.
const bones: Bone[] = [
  [43, 47, -37, 17],
  [33, -65, -14, 16],
  [18, -5, 2, 14],
];

function arm(ctx: Context, pose: Pose, side: "left" | "right", time: number) {
  const idle = Math.sin(time * 0.002 + (side === "left" ? 0 : 1.3));
  const joints = chain(bones, 17, pose, side, idle);
  const elbow = joints[1];
  const wrist = joints[3];
  ctx.save();
  ctx.translate(side === "left" ? 138 : 246, 229);
  ctx.scale(side === "left" ? -1 : 1, 1);
  ribbon(ctx, joints);
  const a = edge(elbow, -1),
    b = edge(elbow, 1);
  const light = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
  light.addColorStop(0, "#bf423e");
  light.addColorStop(0.4, "#f46a60");
  light.addColorStop(1, "#b33432");
  ctx.fillStyle = light;
  ctx.fill();
  ctx.restore();
  return {
    x: 138 - wrist.x,
    y: 229 + wrist.y,
    angle: (-8 + extension(pose, side, 0.8) * 38 + idle * 4) * rad,
    pinch: extension(pose, side, 1),
  };
}

function smile(ctx: Context, amount: number) {
  if (!amount) return;
  ctx.save();
  ctx.translate(201.5, 195);
  ctx.rotate(-0.05);
  const w = 16 + amount * 10;
  const depth = 11 + amount * 26;
  ctx.beginPath();
  ctx.moveTo(-w, -amount * 6);
  ctx.quadraticCurveTo(0, 19 - 15 * amount, w, -amount * 6);
  ctx.bezierCurveTo(
    w * 0.75,
    depth * 1.4,
    -w * 0.75,
    depth * 1.4,
    -w,
    -amount * 6,
  );
  fillSmile(ctx, depth, w * 0.72, amount * 17, [
    "#651413",
    "#d94b4c",
    "#f87a77",
  ]);
  ctx.restore();
}

export function createClawdia(ctx: Context, sheet: HTMLImageElement) {
  // The legs and scarf stay on deck as the shell rocks above them.
  const legs = new Path2D(
    "M0 252H121L130 224L201 240L263 222L265 252H384V384H0Z",
  );
  const face = new Path2D(
    "M0 0H384V145H276Q278 189 270 211C264 232 219 245 203 253C160 241 130 231 122 211Q120 180 112 158L110 145H0Z",
  );
  const wink = new Path2D(
    "M0 0H263L264 107Q287 143 288 165Q279 183 274 211Q245 241 214 252C193 240 154 249 129 214Q130 185 119 163L103 141H0Z",
  );

  // Use two overlapping parts of the same textured pincer, hinged at the palm.
  const palm = new Path2D(
    "M19 159H44Q51 168 65 187Q82 196 108 205C98 241 56 251 19 224Z",
  );
  const thumb = new Path2D(
    "M48 144H85L98 159Q119 189 104 216L78 207L69 187L50 164Z",
  );
  function layer(mask: Path2D, y = 0) {
    ctx.save();
    ctx.clip(mask);
    ctx.drawImage(sheet, 0, y);
    ctx.restore();
  }

  return (pose: Pose, mood: CharacterMood, time: number) => {
    ctx.clearRect(0, 0, 384, 384);
    const left = arm(ctx, pose, "left", time);
    const right = arm(ctx, pose, "right", time);
    layer(legs);
    const { tilt, open } = expression(pose, mood, time);
    ctx.save();
    tiltHead(ctx, "clawdia", tilt);
    const merry = mood === "merry";
    // The original still has both pincers touching the cheeks. Complete the
    // shell behind the portrait where a moving claw exposes its edge.
    ctx.beginPath();
    ctx.ellipse(
      merry ? 205 : 196,
      178,
      94,
      70,
      merry ? -0.21 : 0,
      0,
      2 * Math.PI,
    );
    ctx.save();
    ctx.translate(merry ? 211 : 202, 151);
    ctx.scale(1, 0.91);
    const shell = ctx.createRadialGradient(0, 0, 64, 0, 0, 108);
    shell.addColorStop(0, "#fb817a");
    shell.addColorStop(0.4, "#f77065");
    shell.addColorStop(0.74, "#e3534b");
    shell.addColorStop(1, "#a93439");
    ctx.fillStyle = shell;
    ctx.fill();
    ctx.restore();
    layer(merry ? wink : face, merry ? -384 : 0);
    smile(ctx, open);
    ctx.restore();

    for (const claw of [left, right]) {
      ctx.save();
      if (claw === right) {
        ctx.translate(384, 0);
        ctx.scale(-1, 1);
      }
      ctx.translate(claw.x, claw.y);
      ctx.rotate(claw.angle);
      ctx.translate(-70, -200);
      layer(palm);
      ctx.translate(75, 192);
      ctx.rotate(claw.pinch * 37 * rad);
      ctx.translate(-75, -192);
      layer(thumb);
      ctx.restore();
    }
    return tilt;
  };
}
