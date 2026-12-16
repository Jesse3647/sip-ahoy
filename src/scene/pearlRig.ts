import type { CharacterMood } from "../characters";
import {
  extension,
  expression,
  fillSmile,
  rad,
  tiltHead,
  type Context,
  type Pose,
} from "./rig";

// Three overlapping rays share a shoulder. The outer bone of each ray
// follows its root, opening the fan progressively on the upstroke.
function fin(ctx: Context, pose: Pose, side: "left" | "right", time: number) {
  const near = side === "left";
  const lift = extension(pose, side, 0);
  const wrist = extension(pose, side, 0.7);
  const flutter = Math.sin(time * 0.003 + (near ? 0 : 1.5));
  ctx.save();
  ctx.translate(near ? 173 : 233, 207);
  ctx.scale(near ? -1 : 0.94, 1);
  ctx.rotate((17 - lift * 43 + flutter * 4) * rad);
  const depth = ctx.createLinearGradient(0, 0, 72, 0);
  depth.addColorStop(0, near ? "#005b893d" : "#005277a6");
  depth.addColorStop(0.6, "#077b9300");
  depth.addColorStop(1, "#45778238");
  for (const ray of [1, 0, -1]) {
    const tip = extension(pose, side, 0.9 + ray * 0.1);
    const bend = (ray * (8 + 6 * wrist) - 15 * tip - 5 * flutter) * rad;
    const length = ray === 0 ? 35 : 31;
    const x = 27 + length * Math.cos(bend);
    const y = length * Math.sin(bend);
    ctx.save();
    ctx.rotate(ray * 15 * rad);
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.quadraticCurveTo(31, -14, x, y - 14);
    ctx.bezierCurveTo(x + 19, y - 14, x + 19, y + 14, x, y + 14);
    ctx.quadraticCurveTo(31, 15, 0, 6);
    ctx.quadraticCurveTo(-9, 0, 0, -6);
    const skin = ctx.createLinearGradient(
      28,
      y / 2 - 14,
      28 - y / 2,
      y / 2 + 14,
    );
    skin.addColorStop(0, "#2daab9");
    skin.addColorStop(0.19, "#76dddc");
    skin.addColorStop(0.48, "#43c4cd");
    skin.addColorStop(0.96, "#1686a3");
    skin.addColorStop(1, "#339fb0");
    ctx.fillStyle = skin;
    ctx.fill();
    ctx.fillStyle = depth;
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function smile(ctx: Context, open: number) {
  if (!open) return;
  ctx.save();
  ctx.translate(231, 140);
  ctx.rotate(-10 * rad);
  ctx.beginPath();
  ctx.moveTo(-20, -3 * open);
  ctx.quadraticCurveTo(0, 20 - 10 * open, 20, -3 * open);
  ctx.bezierCurveTo(13, 14 + 18 * open, -13, 14 + 18 * open, -20, -3 * open);
  fillSmile(ctx, 10 + 13 * open, 14, 9 * open, [
    "#411035",
    "#ab3355",
    "#f77a8c",
  ]);
  ctx.restore();
}

export function createPearl(ctx: Context, sheet: HTMLImageElement) {
  // The arms-up portrait exposes the whole curled tail and most of the
  // dorsal ridge. Continue the ridge behind the moving near fin.
  const body = new Path2D(
    "M172 173H231Q253 196 251 215H384V384H0V222H158L180 208Z",
  );
  const ridge = new Path2D(
    "M178 166Q157 147 141 166C138 173 121 184 144 190Q158 196 149 206Q137 222 158 227L192 216L180 171Z",
  );
  const head = new Path2D(
    "M0 0H311V160L239 162Q206 180 156 164Q139 158 132 162H0Z",
  );
  const wink = new Path2D("M0 0H295V155L254 167Q235 182 170 172H0Z");
  return (pose: Pose, mood: CharacterMood, time: number) => {
    const merry = mood === "merry";
    const { tilt, open } = expression(pose, mood, time);
    ctx.clearRect(0, 0, 384, 384);

    // Let the tail trail behind the nod, with both fins anchored to the trunk.
    const alignBody = () => {
      ctx.save();
      ctx.translate(merry ? 216 : 201, 165);
      ctx.rotate((3 * Math.sin(time * 0.0016 - 1) - tilt / 2) * rad);
      ctx.scale(1, 1.07);
      ctx.translate(-201, merry ? -174 : -178);
    };
    alignBody();
    fin(ctx, pose, "right", time);
    const shade = ctx.createLinearGradient(140, 205, 176, 205);
    shade.addColorStop(0, "#49c6d0");
    shade.addColorStop(1, "#127498");
    ctx.fillStyle = shade;
    ctx.fill(ridge);
    ctx.clip(body);
    ctx.drawImage(sheet, -384, 0);
    ctx.restore();

    ctx.save();
    tiltHead(ctx, "pearl", tilt);
    ctx.clip(merry ? wink : head);
    ctx.drawImage(sheet, 0, merry ? -384 : 0);
    smile(ctx, open);
    ctx.restore();

    alignBody();
    fin(ctx, pose, "left", time);
    ctx.restore();
    return tilt;
  };
}
