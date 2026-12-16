import type { CharacterMood } from "../characters";
import {
  chain,
  edge,
  expression,
  fillSmile,
  rad,
  ribbon,
  tiltHead,
  type Bone,
  type Context,
  type Pose,
} from "./rig";

type Swimmer = "pip" | "sunny" | "finn";
type Anatomy = {
  // Shoulder positions and bone lengths in a 384px portrait cell.
  shoulders: [left: number, right: number, y: number];
  bones: Bone[];
  radius: number;
  skin: [rim: string, light: string, middle: string, shadow: string];
  body: string;
  scarf: string;
  face: string;
  wink: string;
};

const anatomy: Record<Swimmer, Anatomy> = {
  pip: {
    shoulders: [139, 258, 229],
    radius: 17,
    bones: [
      [29, 43, -24, 23],
      [22, 9, -16, 22],
      [19, 9, -13, 17],
      [12, 8, -14, 16],
    ],
    skin: ["#484347", "#544d51", "#362f32", "#1b1617"],
    body: "M149 215Q196 230 258 209Q260 241 279 266H384V384H0V266L117 258Q128 235 149 215Z",
    scarf: "M149 215Q193 229 258 209Q264 219 259 229L228 241H181L149 231Z",
    face: "M0 0H384V208L271 209Q212 234 122 213H0Z",
    wink: "M0 0H384V189H264Q202 233 129 218H0Z",
  },
  sunny: {
    shoulders: [148, 246, 237],
    radius: 19,
    bones: [
      [32, 106, -21, 23],
      [26, -12, -14, 28],
      [26, -7, -12, 29],
      [21, -5, -14, 27],
    ],
    skin: ["#83cf85", "#a9ed9e", "#8ade8d", "#448c45"],
    body: "M143 204L158 236L142 255Q129 228 102 239Q78 256 84 301L0 307V384H384V301L283 292Q291 257 265 238L245 250L237 235L241 202Z",
    scarf: "M149 209L239 205L241 221Q239 244 203 246Q162 248 149 209Z",
    face: "M0 0H384V205L249 212Q205 239 130 214H0Z",
    wink: "M0 0H384V176L258 188Q238 213 190 216L139 215L0 199Z",
  },
  finn: {
    shoulders: [122, 258, 210],
    radius: 19,
    bones: [
      [20, 18, -23, 25],
      [20, 10, -14, 23],
      [17, 9, -17, 17],
      [10, 5, -13, 16],
    ],
    skin: ["#64b5e3", "#78c5fa", "#529cda", "#2c6597"],
    body: "M125 188H257Q264 219 256 243L255 258H343V384H0V280L122 252Q117 216 125 188Z",
    scarf: "M124 190Q194 216 260 190Q254 218 201 223Q142 224 124 190Z",
    face: "M0 0H384V161L288 168Q268 198 191 205Q121 195 98 170L0 164Z",
    wink: "M112 0H384V179L265 196Q175 211 143 185Q133 153 100 146Z",
  },
};

function flipper(
  ctx: Context,
  id: Swimmer,
  pose: Pose,
  side: "left" | "right",
  time: number,
) {
  const {
    shoulders: [left, right, y],
    radius,
    bones,
    skin,
  } = anatomy[id];
  const mirror = side === "left";
  const idle = Math.sin(time * 0.0018 + (mirror ? 0 : 1.3));
  const joints = chain(bones, radius, pose, side, idle);
  const root = joints[0];
  const middle = joints[2];
  const tip = joints[4];
  ctx.save();
  ctx.translate(mirror ? left : right, y);
  ctx.scale(mirror ? -1 : 1, 1);
  ribbon(ctx, joints);
  ctx.arc(
    0,
    0,
    radius,
    root.angle - Math.PI / 2,
    root.angle + Math.PI / 2,
    true,
  );

  // The highlight follows the bend. Shade the shoulder underneath the scarf.
  const a = edge(middle, -1),
    b = edge(middle, 1);
  const light = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
  light.addColorStop(0, skin[0]);
  light.addColorStop(0.2, skin[1]);
  light.addColorStop(0.6, skin[2]);
  light.addColorStop(1, skin[3]);
  ctx.fillStyle = light;
  ctx.fill();
  ctx.save();
  ctx.translate(middle.x, middle.y);
  ctx.rotate(middle.angle);
  ctx.scale(Math.hypot(tip.x, tip.y) * 0.55 + tip.radius, middle.radius * 1.15);
  const contour = ctx.createRadialGradient(0, -0.15, 0.32, 0, 0, 1.12);
  contour.addColorStop(0, "#ffffff0f");
  contour.addColorStop(0.55, "#2b140000");
  contour.addColorStop(1, "#2514005a");
  ctx.fillStyle = contour;
  ctx.fill();
  ctx.restore();
  const shade = ctx.createLinearGradient(0, 0, tip.x, tip.y);
  shade.addColorStop(0, "#1e121429");
  shade.addColorStop(0.56, "#1e121400");
  shade.addColorStop(1, "#ffffff0d");
  ctx.fillStyle = shade;
  ctx.fill();
  if (id === "sunny") {
    // Keep the spots attached to the last two bones as the tip flexes.
    ctx.fillStyle = "#197d50a6";
    for (const [joint, offset, r] of [
      [2, -0.22, 7],
      [3, 0.34, 8],
      [4, -0.18, 10],
    ]) {
      const { x, y } = edge(joints[joint], offset);
      ctx.beginPath();
      ctx.ellipse(
        x,
        y,
        r * 1.15,
        r * 0.83,
        joints[joint].angle,
        0,
        2 * Math.PI,
      );
      ctx.fill();
    }
  }
  ctx.restore();
}

function smile(ctx: Context, id: Swimmer, amount: number) {
  if (!amount) return;
  ctx.save();
  const beak = id === "pip";
  if (beak) ctx.translate(211, 166);
  else if (id === "sunny") ctx.translate(206, 178);
  else ctx.translate(192, 145);
  if (id === "sunny") ctx.rotate(-6 * rad);
  const width = id === "finn" ? 37 : 32;
  const arch = id === "sunny" ? 12 : 17;
  const depth = arch + amount * (id === "finn" ? 29 : 22);
  ctx.beginPath();
  ctx.moveTo(-width, 0);
  const curve = 0.34 + amount * 0.32;
  ctx.quadraticCurveTo(0, 2 * arch - amount * 10, width, 0);
  ctx.bezierCurveTo(
    width * curve,
    depth * 1.33,
    -width * curve,
    depth * 1.33,
    -width,
    0,
  );
  if (beak) {
    ctx.lineJoin = "round";
    ctx.lineWidth = 5 * amount;
    ctx.strokeStyle = "#ed771f";
    ctx.stroke();
  }
  fillSmile(ctx, depth, width * 0.64, amount * 17, [
    "#531610",
    "#a63736",
    "#ee7874",
  ]);
  ctx.restore();
}

function createSwimmer(ctx: Context, sheet: HTMLImageElement, id: Swimmer) {
  const part = anatomy[id];
  const body = new Path2D(part.body);
  const scarf = new Path2D(part.scarf);
  const face = new Path2D(part.face);
  const wink = new Path2D(part.wink);
  return (pose: Pose, mood: CharacterMood, time: number) => {
    const { tilt, open } = expression(pose, mood, time);
    ctx.clearRect(0, 0, 384, 384);
    // The arms-up portraits expose Pip's belly and Sunny's shell. Finn's
    // resting portrait supplies his tail, which sways under the head.
    ctx.save();
    if (id === "finn") {
      tiltHead(ctx, id, -tilt * 0.7 + Math.sin(time * 0.002 - 0.5) * 3);
      ctx.beginPath();
      ctx.ellipse(190, 218, 76, 54, 0, 0, Math.PI * 2);
      const back = ctx.createLinearGradient(0, 180, 0, 270);
      back.addColorStop(0, "#65aee7");
      back.addColorStop(1, "#3978ae");
      ctx.fillStyle = back;
      ctx.fill();
    } else if (id === "sunny") {
      ctx.beginPath();
      ctx.ellipse(187, 264, 97, 68, 0, 0, Math.PI * 2);
      const shell = ctx.createRadialGradient(187, 279, 65, 187, 279, 100);
      shell.addColorStop(0, "#ae5c0b");
      shell.addColorStop(0.47, "#ffce48");
      shell.addColorStop(1, "#db8909");
      ctx.fillStyle = shell;
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.ellipse(196, 220, 63, 18, -0.11, 0, Math.PI * 2);
      ctx.fillStyle = "#25665e";
      ctx.fill();
    }
    ctx.save();
    ctx.clip(body);
    ctx.drawImage(sheet, id === "finn" ? 0 : -384, 0);
    ctx.restore();
    flipper(ctx, id, pose, "left", time);
    flipper(ctx, id, pose, "right", time);
    ctx.clip(scarf);
    ctx.drawImage(sheet, id === "finn" ? 0 : -384, 0);
    ctx.restore();

    ctx.save();
    tiltHead(ctx, id, tilt);
    const merry = mood === "merry";
    if (id === "finn" && merry) {
      // In the winking portrait, a fin covers the left cheek.
      ctx.beginPath();
      ctx.ellipse(165, 141, 67, 55, 0.27, 0, Math.PI * 2);
      ctx.fillStyle = "#579bd5";
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(170, 151, 66, 43, 0.35, 0, Math.PI * 2);
      const cheek = ctx.createLinearGradient(122, 141, 106, 178);
      cheek.addColorStop(0, "#efdfca");
      cheek.addColorStop(1, "#b9987f");
      ctx.fillStyle = cheek;
      ctx.fill();
    }
    ctx.clip(merry ? wink : face);
    ctx.drawImage(sheet, 0, merry ? -384 : 0);
    smile(ctx, id, open);
    ctx.restore();
    return tilt;
  };
}

export const createPip = (ctx: Context, sheet: HTMLImageElement) =>
  createSwimmer(ctx, sheet, "pip");
export const createFinn = (ctx: Context, sheet: HTMLImageElement) =>
  createSwimmer(ctx, sheet, "finn");
export const createSunny = (ctx: Context, sheet: HTMLImageElement) =>
  createSwimmer(ctx, sheet, "sunny");
