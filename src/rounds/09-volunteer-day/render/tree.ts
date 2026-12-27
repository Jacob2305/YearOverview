// Original trees with big expressive faces, drawn from scratch.
// Everything is drawn around (0, 0) = the middle of the plot, size S.
export type Mood = 'happy' | 'needy' | 'panic' | 'annoyed' | 'joy';

const INK = '#3b2a20';
const LEAF = '#4cb848';
const LEAF_DARK = '#2f8a33';
const LEAF_LIGHT = '#7ad86a';
const BARK = '#9a6236';

function blob(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.moveTo(x + r, y);
  ctx.arc(x, y, r, 0, Math.PI * 2);
}

function stroke(ctx: CanvasRenderingContext2D, w: number) {
  ctx.lineWidth = w;
  ctx.strokeStyle = INK;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
}

/** A face on a round shape of radius r at (x, y). `look` = where the eyes look (-1..1). */
export function drawFace(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, mood: Mood, t: number, lookX = 0, lookY = 0) {
  const ex = r * 0.38, ey = y - r * 0.12, w = Math.max(1.5, r * 0.09);
  ctx.save();
  // Eyes
  const blink = mood === 'happy' && (t % 3.7) < 0.12;
  for (const sx of [-1, 1]) {
    const cx = x + sx * ex;
    if (mood === 'joy' || blink) {
      // ^ ^ closed happy eyes
      ctx.beginPath();
      ctx.arc(cx, ey + r * 0.05, r * 0.15, Math.PI * 1.1, Math.PI * 1.9);
      stroke(ctx, w);
      continue;
    }
    const big = mood === 'panic' ? 1.35 : mood === 'needy' ? 1.12 : 1;
    ctx.beginPath();
    ctx.ellipse(cx, ey, r * 0.17 * big, r * 0.21 * big, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
    stroke(ctx, w * 0.8);
    const pr = r * (mood === 'panic' ? 0.06 : 0.09);
    const jitter = mood === 'panic' ? Math.sin(t * 50 + sx) * r * 0.03 : 0;
    ctx.beginPath();
    ctx.arc(cx + lookX * r * 0.07 + jitter, ey + lookY * r * 0.08, pr, 0, Math.PI * 2);
    ctx.fillStyle = INK;
    ctx.fill();
    // Brows
    ctx.beginPath();
    if (mood === 'annoyed') {
      ctx.moveTo(cx - sx * r * 0.2, ey - r * 0.32);
      ctx.lineTo(cx + sx * r * 0.18, ey - r * 0.2);
    } else if (mood === 'needy' || mood === 'panic') {
      ctx.moveTo(cx - sx * r * 0.18, ey - r * 0.26);
      ctx.lineTo(cx + sx * r * 0.18, ey - r * 0.36);
    }
    stroke(ctx, w);
  }
  // Mouth
  const my = y + r * 0.32;
  ctx.beginPath();
  if (mood === 'happy' || mood === 'joy') {
    ctx.arc(x, my - r * 0.12, r * (mood === 'joy' ? 0.3 : 0.24), 0.2 * Math.PI, 0.8 * Math.PI);
    stroke(ctx, w);
    // Rosy cheeks
    ctx.fillStyle = 'rgba(255,120,120,0.45)';
    for (const sx of [-1, 1]) { ctx.beginPath(); ctx.ellipse(x + sx * r * 0.58, y + r * 0.15, r * 0.12, r * 0.08, 0, 0, Math.PI * 2); ctx.fill(); }
  } else if (mood === 'needy') {
    ctx.ellipse(x, my, r * 0.1, r * 0.12, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#7a2e2e';
    ctx.fill();
    stroke(ctx, w * 0.8);
  } else if (mood === 'panic') {
    ctx.ellipse(x, my + r * 0.02, r * 0.2, r * 0.18 + Math.abs(Math.sin(t * 18)) * r * 0.05, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#7a2e2e';
    ctx.fill();
    stroke(ctx, w * 0.8);
    // Sweat drop
    ctx.beginPath();
    const sx = x + r * 0.75, sy = y - r * 0.35 + ((t * 1.5) % 1) * r * 0.3;
    ctx.moveTo(sx, sy - r * 0.16);
    ctx.quadraticCurveTo(sx + r * 0.12, sy, sx, sy + r * 0.08);
    ctx.quadraticCurveTo(sx - r * 0.12, sy, sx, sy - r * 0.16);
    ctx.fillStyle = '#8fd3ff';
    ctx.fill();
    stroke(ctx, w * 0.6);
  } else {
    // annoyed: wobbly flat line
    ctx.moveTo(x - r * 0.22, my);
    ctx.quadraticCurveTo(x - r * 0.08, my - r * 0.06, x, my);
    ctx.quadraticCurveTo(x + r * 0.08, my + r * 0.06, x + r * 0.22, my - r * 0.02);
    stroke(ctx, w);
  }
  ctx.restore();
}

/** Where the fruits hang on a big tree (unit circle around the canopy middle). */
export const FRUIT_SPOTS: [number, number][] = [
  [-0.75, -0.25], [0.75, -0.2], [-0.5, -0.75], [0.5, -0.72], [0, -0.95],
  [-0.9, 0.3], [0.9, 0.32], [-0.55, 0.65], [0.55, 0.66], [0.05, 0.85],
];

export interface TreeLook {
  stage: number; // 0..5
  growth: number; // 0..1
  mood: Mood;
  fruit: number; // fruits still hanging
  sway: number; // seconds, for gentle movement
  look: [number, number];
}

/** The canopy (centre and radius) for a stage, so bubbles, flies and fruit can be placed around it. */
export function canopyOf(stage: number, growth: number, S: number) {
  if (stage <= 0) return { x: 0, y: S * 0.12, r: S * 0.13 };
  if (stage === 1) return { x: 0, y: S * 0.0, r: S * (0.12 + 0.08 * ((growth - 0.12) / 0.28)) };
  if (stage === 2) return { x: 0, y: -S * 0.06, r: S * (0.2 + 0.05 * ((growth - 0.4) / 0.3)) };
  return { x: 0, y: -S * 0.08, r: S * 0.3 };
}

export function drawTree(ctx: CanvasRenderingContext2D, S: number, look: TreeLook) {
  const { stage, growth, mood, sway } = look;
  const lw = Math.max(1.5, S * 0.035);
  const cp = canopyOf(stage, growth, S);
  const lean = Math.sin(sway * 1.6) * S * 0.01;
  ctx.save();
  // Soft shadow
  ctx.beginPath();
  ctx.ellipse(0, S * 0.33, S * (stage >= 2 ? 0.28 : 0.18), S * 0.06, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(40,25,10,0.22)';
  ctx.fill();

  if (stage === 0) {
    // A dirt mound with a seed peeking out.
    ctx.beginPath();
    ctx.ellipse(0, S * 0.3, S * 0.26, S * 0.1, 0, Math.PI, 0);
    ctx.closePath();
    ctx.fillStyle = '#7b4f2c';
    ctx.fill();
    stroke(ctx, lw);
    ctx.beginPath();
    ctx.ellipse(cp.x, cp.y, cp.r, cp.r * 1.1, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#c99556';
    ctx.fill();
    stroke(ctx, lw);
    drawFace(ctx, cp.x, cp.y + cp.r * 0.05, cp.r, mood, sway, look.look[0], look.look[1]);
    ctx.restore();
    return;
  }

  if (stage === 1) {
    // A sprout: stem, two leaves and a round bud with a face.
    ctx.beginPath();
    ctx.moveTo(0, S * 0.34);
    ctx.quadraticCurveTo(lean * 2, S * 0.2, cp.x + lean, cp.y + cp.r * 0.8);
    ctx.lineWidth = S * 0.05;
    ctx.strokeStyle = LEAF_DARK;
    ctx.stroke();
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(sx * S * 0.12 + lean, S * 0.2, S * 0.1, S * 0.05, sx * -0.5, 0, Math.PI * 2);
      ctx.fillStyle = LEAF_LIGHT;
      ctx.fill();
      stroke(ctx, lw * 0.8);
    }
    ctx.beginPath();
    ctx.arc(cp.x + lean, cp.y, cp.r, 0, Math.PI * 2);
    ctx.fillStyle = LEAF;
    ctx.fill();
    stroke(ctx, lw);
    drawFace(ctx, cp.x + lean, cp.y + cp.r * 0.05, cp.r, mood, sway, look.look[0], look.look[1]);
    ctx.restore();
    return;
  }

  // Young / big / fruiting / finished: trunk + a cloudy canopy.
  const trunkW = stage === 2 ? S * 0.09 : S * 0.13;
  ctx.beginPath();
  ctx.moveTo(-trunkW / 2, S * 0.34);
  ctx.lineTo(-trunkW * 0.35 + lean, cp.y + cp.r * 0.5);
  ctx.lineTo(trunkW * 0.35 + lean, cp.y + cp.r * 0.5);
  ctx.lineTo(trunkW / 2, S * 0.34);
  ctx.closePath();
  ctx.fillStyle = BARK;
  ctx.fill();
  stroke(ctx, lw);

  const r = cp.r, cx = cp.x + lean, cy = cp.y;
  ctx.beginPath();
  blob(ctx, cx - r * 0.55, cy + r * 0.15, r * 0.55);
  blob(ctx, cx + r * 0.55, cy + r * 0.15, r * 0.55);
  blob(ctx, cx - r * 0.3, cy - r * 0.4, r * 0.55);
  blob(ctx, cx + r * 0.3, cy - r * 0.4, r * 0.55);
  blob(ctx, cx, cy + r * 0.05, r * 0.75);
  ctx.fillStyle = INK;
  ctx.save();
  ctx.lineWidth = lw * 2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = stage >= 5 ? '#58c95a' : LEAF;
  ctx.fill();
  // Highlights
  ctx.beginPath();
  blob(ctx, cx - r * 0.35, cy - r * 0.45, r * 0.22);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fill();

  // Fruit
  if (stage >= 4 && look.fruit > 0) {
    for (let k = 0; k < Math.min(look.fruit, FRUIT_SPOTS.length); k++) {
      const [fx, fy] = FRUIT_SPOTS[k];
      const bob = Math.sin(sway * 3 + k) * S * 0.006;
      ctx.beginPath();
      ctx.arc(cx + fx * r * 0.95, cy + fy * r * 0.85 + bob, S * 0.055, 0, Math.PI * 2);
      ctx.fillStyle = '#ef3b3b';
      ctx.fill();
      stroke(ctx, lw * 0.7);
      ctx.beginPath();
      ctx.arc(cx + fx * r * 0.95 - S * 0.018, cy + fy * r * 0.85 - S * 0.018 + bob, S * 0.015, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.fill();
    }
  }
  drawFace(ctx, cx, cy + r * 0.05, r * 0.62, mood, sway, look.look[0], look.look[1]);
  ctx.restore();
}

/** A sad stump with X eyes. `fade` 0..1. */
export function drawStump(ctx: CanvasRenderingContext2D, S: number, fade: number) {
  const lw = Math.max(1.5, S * 0.035);
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, fade));
  ctx.beginPath();
  ctx.moveTo(-S * 0.17, S * 0.32);
  ctx.lineTo(-S * 0.14, S * 0.06);
  ctx.lineTo(S * 0.14, S * 0.06);
  ctx.lineTo(S * 0.17, S * 0.32);
  ctx.closePath();
  ctx.fillStyle = BARK;
  ctx.fill();
  stroke(ctx, lw);
  ctx.beginPath();
  ctx.ellipse(0, S * 0.06, S * 0.14, S * 0.05, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#d9a46c';
  ctx.fill();
  stroke(ctx, lw);
  // X eyes
  for (const sx of [-1, 1]) {
    const x = sx * S * 0.065, y = S * 0.17, d = S * 0.03;
    ctx.beginPath();
    ctx.moveTo(x - d, y - d); ctx.lineTo(x + d, y + d);
    ctx.moveTo(x + d, y - d); ctx.lineTo(x - d, y + d);
    stroke(ctx, lw);
  }
  ctx.beginPath();
  ctx.arc(0, S * 0.28, S * 0.04, Math.PI * 1.15, Math.PI * 1.85);
  stroke(ctx, lw);
  ctx.restore();
}
