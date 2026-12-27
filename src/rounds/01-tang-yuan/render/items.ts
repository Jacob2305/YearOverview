// Drawing the food. Each thing has its own SHAPE, not just colour:
//   raw dough      round lumpy ball
//   kneaded dough  smooth flat disc with a ring
//   raw red beans  a pile of separate little bean ovals (NOT ready to use)
//   mashed bean    one smooth dark-red dome with a swirl, on a dish (ready to use)
//   sesame         paper circle with many black seeds
//   filled dough   flat disc with the filling on top + a badge
//   plate          an empty white plate with a blue rim
//   dirty plate    the same plate, grey-brown with smears and crumbs
//   dish           three glossy balls on a plate; burnt = grey sludge with bubbles;
//                  plain (no filling) = balls with a crossed-out badge
// The badge over filled food shows a bean shape and/or black seeds.
import type { Item } from '../logic/types';

const INK = '#3b2a20';

export type Ctx = CanvasRenderingContext2D;

function circle(ctx: Ctx, x: number, y: number, r: number, fill: string, stroke?: string, lw = 1.5) {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0.1, r), 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) { ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke(); }
}

function ellipse(ctx: Ctx, x: number, y: number, rx: number, ry: number, fill: string, stroke?: string, lw = 1.5) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) { ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke(); }
}

export function drawRawDough(ctx: Ctx, x: number, y: number, s: number) {
  const r = s * 0.3;
  // A lumpy ball: a big circle plus three bumps.
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.arc(x - r * 0.6, y - r * 0.55, r * 0.45, 0, Math.PI * 2);
  ctx.arc(x + r * 0.65, y - r * 0.4, r * 0.4, 0, Math.PI * 2);
  ctx.arc(x + r * 0.2, y + r * 0.7, r * 0.42, 0, Math.PI * 2);
  ctx.fillStyle = '#fff6e6';
  ctx.fill();
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = '#b8956a';
  ctx.stroke();
  circle(ctx, x - r * 0.3, y - r * 0.3, r * 0.22, '#ffffff');
}

export function drawKneadedDough(ctx: Ctx, x: number, y: number, s: number) {
  ellipse(ctx, x, y + s * 0.05, s * 0.44, s * 0.22, '#f3dfbb', '#b8956a', 1.8);
  ellipse(ctx, x, y, s * 0.44, s * 0.22, '#ffefd2', '#b8956a', 1.8);
  ctx.beginPath();
  ctx.ellipse(x, y, s * 0.28, s * 0.13, 0, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(184,149,106,0.7)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

function beanShape(ctx: Ctx, x: number, y: number, r: number, rot: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ellipse(ctx, 0, 0, r * 1.25, r * 0.8, '#9b2335', '#4a0f18', 1.2);
  circle(ctx, -r * 0.35, -r * 0.25, r * 0.25, '#e07a86');
  ctx.restore();
}

/** Raw red beans: a heap of separate little beans (each with a white spot). */
export function drawRawBeans(ctx: Ctx, x: number, y: number, s: number) {
  const r = s * 0.1;
  const spots: [number, number, number][] = [
    [-0.22, 0.12, 0.3], [0, 0.16, -0.5], [0.22, 0.1, 0.9], [-0.12, -0.04, -1.1],
    [0.12, -0.06, 0.2], [-0.3, -0.12, 1.4], [0.3, -0.14, -0.3], [0, -0.22, 0.7],
  ];
  for (const [dx, dy, rot] of spots) beanShape(ctx, x + dx * s, y + dy * s, r, rot);
}

export function drawMashedBeans(ctx: Ctx, x: number, y: number, s: number) {
  // A smooth dome on a little dish.
  ellipse(ctx, x, y + s * 0.16, s * 0.4, s * 0.12, '#f1e6d4', '#b8a58a', 1.2);
  ctx.beginPath();
  ctx.moveTo(x - s * 0.32, y + s * 0.15);
  ctx.quadraticCurveTo(x - s * 0.3, y - s * 0.3, x, y - s * 0.3);
  ctx.quadraticCurveTo(x + s * 0.3, y - s * 0.3, x + s * 0.32, y + s * 0.15);
  ctx.closePath();
  ctx.fillStyle = '#7a1f2b';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#3d0d14';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y - s * 0.02, s * 0.12, Math.PI * 1.1, Math.PI * 2.2);
  ctx.strokeStyle = '#b4485a';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function seeds(ctx: Ctx, x: number, y: number, s: number, n: number, spread: number) {
  ctx.fillStyle = '#111';
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996; // golden angle: an even spread that looks random
    const d = Math.sqrt((i + 0.5) / n) * spread;
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d, s * 0.045, s * 0.028, a, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawSesame(ctx: Ctx, x: number, y: number, s: number) {
  // A small paper circle piled with black seeds.
  circle(ctx, x, y, s * 0.36, '#f4ecd8', '#a8977a', 1.5);
  seeds(ctx, x, y, s, 16, s * 0.27);
}

/** A small rounded label above food, showing which fillings are inside. */
export function drawBadge(ctx: Ctx, x: number, y: number, s: number, f: { bean?: boolean; sesame?: boolean }, plain = false) {
  const n = (f.bean ? 1 : 0) + (f.sesame ? 1 : 0);
  if (!n) {
    if (plain) drawNoFilling(ctx, x, y, s * 0.34);
    return;
  }
  const h = s * 0.34, w = h * (n === 2 ? 1.9 : 1.05);
  const bx = x - w / 2, by = y - h / 2;
  ctx.beginPath();
  ctx.roundRect(bx, by, w, h, h * 0.35);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = INK;
  ctx.stroke();
  let cx = x - (n === 2 ? w * 0.25 : 0);
  if (f.bean) { beanShape(ctx, cx, y, h * 0.24, -0.4); cx += w * 0.5; }
  if (f.sesame) {
    ctx.fillStyle = '#111';
    for (const [dx, dy] of [[-0.18, 0.12], [0.18, 0.12], [0, -0.16]]) {
      ctx.beginPath();
      ctx.ellipse(cx + dx * h, y + dy * h, h * 0.1, h * 0.065, 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** "No filling": a white circle with a red line through it. */
function drawNoFilling(ctx: Ctx, x: number, y: number, h: number) {
  circle(ctx, x, y, h * 0.5, '#ffffff', INK, 1.5);
  ctx.beginPath();
  ctx.arc(x, y, h * 0.32, 0, Math.PI * 2);
  ctx.moveTo(x - h * 0.23, y + h * 0.23);
  ctx.lineTo(x + h * 0.23, y - h * 0.23);
  ctx.strokeStyle = '#d62f3a';
  ctx.lineWidth = 2;
  ctx.stroke();
}

/** Kneaded dough with filling(s): the filling sits on top of the disc. */
export function drawFilledDough(ctx: Ctx, x: number, y: number, s: number, f: { bean?: boolean; sesame?: boolean }, badge = true) {
  drawKneadedDough(ctx, x, y, s);
  if (f.bean) {
    ellipse(ctx, x - (f.sesame ? s * 0.08 : 0), y, s * 0.15, s * 0.08, '#7a1f2b', '#3d0d14', 1);
  }
  if (f.sesame) seeds(ctx, x + (f.bean ? s * 0.1 : 0), y, s * 0.8, 7, s * 0.09);
  if (badge) drawBadge(ctx, x, y - s * 0.42, s, f);
}

/** A white plate with a blue rim (seen from above). */
export function drawPlate(ctx: Ctx, x: number, y: number, s: number) {
  const r = s * 0.44;
  circle(ctx, x, y, r, '#ffffff', '#4c87c9', 2.5);
  circle(ctx, x, y, r * 0.66, '#ffffff', '#b8d4f0', 1.2);
  ctx.beginPath();
  ctx.arc(x, y, r * 0.82, Math.PI * 1.15, Math.PI * 1.45);
  ctx.strokeStyle = '#d7e8fa';
  ctx.lineWidth = 2;
  ctx.stroke();
}

/** A dirty plate: a dull plate with brown smears and crumbs (shape differs from a clean one too). */
export function drawDirtyPlate(ctx: Ctx, x: number, y: number, s: number) {
  const r = s * 0.44;
  circle(ctx, x, y, r, '#d9d4c7', '#7d7766', 2.5);
  circle(ctx, x, y, r * 0.66, '#cfc8b6', '#9c9580', 1.2);
  // Smears.
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(122,72,38,0.75)';
  ctx.lineWidth = Math.max(2, s * 0.07);
  ctx.beginPath();
  ctx.arc(x, y, r * 0.5, Math.PI * 0.1, Math.PI * 0.75);
  ctx.moveTo(x - r * 0.45, y - r * 0.2);
  ctx.quadraticCurveTo(x - r * 0.1, y - r * 0.5, x + r * 0.35, y - r * 0.3);
  ctx.stroke();
  ctx.restore();
  // Crumbs.
  for (const [dx, dy] of [[0.2, 0.15], [-0.25, 0.3], [0.05, -0.05], [0.4, -0.05]]) circle(ctx, x + dx * r, y + dy * r, Math.max(1, r * 0.08), '#7a4826');
}

/** Three cooked tang yuan. `floating` = bright and up; otherwise sunk and pale. */
export function drawBalls(ctx: Ctx, x: number, y: number, s: number, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const r = s * 0.13;
  for (const [dx, dy] of [[-0.14, 0.05], [0.14, 0.05], [0, -0.1]]) {
    circle(ctx, x + dx * s, y + dy * s, r, '#fffdf8', '#c8b89c', 1.3);
    circle(ctx, x + dx * s - r * 0.35, y + dy * s - r * 0.35, r * 0.3, '#ffffff');
  }
  ctx.restore();
}

export function drawSludge(ctx: Ctx, x: number, y: number, s: number) {
  ctx.beginPath();
  const r = s * 0.28;
  ctx.moveTo(x - r, y);
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI + (i / 8) * Math.PI * 2;
    const rr = r * (i % 2 ? 0.8 : 1.05);
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.8);
  }
  ctx.closePath();
  ctx.fillStyle = '#7d8370';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#3e4236';
  ctx.stroke();
  circle(ctx, x - r * 0.3, y - r * 0.1, r * 0.18, '#a3aa93', '#3e4236', 1);
  circle(ctx, x + r * 0.35, y + r * 0.15, r * 0.12, '#a3aa93', '#3e4236', 1);
}

export type Fillings = { bean?: boolean; sesame?: boolean; spoiled?: boolean };

/** A plate of cooked tang yuan (spoiled = burnt sludge, no filling = crossed-out badge). */
export function drawDish(ctx: Ctx, x: number, y: number, s: number, d: Fillings, badge = true) {
  drawPlate(ctx, x, y, s);
  if (d.spoiled) { drawSludge(ctx, x, y, s); return; }
  circle(ctx, x, y, s * 0.3, '#fbe3d4'); // sweet soup
  drawBalls(ctx, x, y, s);
  if (badge) drawBadge(ctx, x, y - s * 0.46, s, d, true);
}

/** Any item, centred at (x, y), about `s` px wide. */
export function drawItem(ctx: Ctx, it: Item, x: number, y: number, s: number) {
  switch (it.k) {
    case 'dough':
      if (!it.done) drawRawDough(ctx, x, y, s);
      else if (it.bean || it.sesame) drawFilledDough(ctx, x, y, s, it);
      else drawKneadedDough(ctx, x, y, s);
      return;
    case 'beans':
      if (it.done) drawMashedBeans(ctx, x, y, s);
      else drawRawBeans(ctx, x, y, s);
      return;
    case 'sesame':
      drawSesame(ctx, x, y, s);
      return;
    case 'plate':
      drawPlate(ctx, x, y, s);
      return;
    case 'dish':
      drawDish(ctx, x, y, s, it);
      return;
    case 'dirty':
      drawDirtyPlate(ctx, x, y, s);
  }
}

/** A ring showing progress 0..1 (work, cooking). */
export function drawRing(ctx: Ctx, x: number, y: number, r: number, p: number, color: string) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, Math.min(1, p)));
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.stroke();
}

/** A round check-mark badge (food is ready). */
export function drawCheck(ctx: Ctx, x: number, y: number, r: number) {
  circle(ctx, x, y, r, '#27ae60', '#ffffff', 2);
  ctx.beginPath();
  ctx.moveTo(x - r * 0.45, y);
  ctx.lineTo(x - r * 0.1, y + r * 0.4);
  ctx.lineTo(x + r * 0.5, y - r * 0.35);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

/** A warning triangle with "!" (about to spoil / order running out). */
export function drawWarning(ctx: Ctx, x: number, y: number, r: number, on: boolean) {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r, y + r * 0.8);
  ctx.lineTo(x - r, y + r * 0.8);
  ctx.closePath();
  ctx.fillStyle = on ? '#e8303a' : '#ffd23f';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = on ? '#ffffff' : INK;
  ctx.font = `900 ${Math.round(r * 1.3)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('!', x, y + r * 0.15);
}
