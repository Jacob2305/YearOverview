// Drawing the kitchen: tiles (drawn once into an offscreen canvas), pots,
// Auntie at the serving window, highlights. Seen from above, slightly
// angled: stations have a top face and a darker front face.
import type { KitchenMap, TileType } from '../logic/map';
import type { Pot } from '../logic/types';
import { drawBadge, drawBalls, drawCheck, drawDirtyPlate, drawPlate, drawRawBeans, drawRawDough, drawRing, drawSesame, drawSludge, drawWarning, type Ctx } from './items';

export const TOP = 0.8; // share of a tile that is the top face
const INK = '#3b2a20';

/** Where food sits on a station tile. */
export const itemY = (py: number, T: number) => py + T * TOP * 0.52;

const COLORS: Record<string, [string, string]> = {
  C: ['#eab676', '#c48a48'], K: ['#eab676', '#c48a48'], M: ['#eab676', '#c48a48'],
  D: ['#c98d4b', '#9a6530'], B: ['#c98d4b', '#9a6530'], S: ['#c98d4b', '#9a6530'], L: ['#c98d4b', '#9a6530'],
  P: ['#5d6474', '#3c414d'], O: ['#ffd96a', '#d9a92c'], X: ['#4c9a68', '#2f6b45'],
  R: ['#b9c3cc', '#86919c'], W: ['#cfd8df', '#93a1ad'],
};

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, fill: string, stroke?: string) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) { ctx.lineWidth = 1.5; ctx.strokeStyle = stroke; ctx.stroke(); }
}

/**
 * One station tile at (px, py). Used for the kitchen and the how-to pictures.
 * `stock` = how many plates to draw on the plate stack (L) / dirty-plate spot
 * (R); the kitchen draws those every frame with drawStack, so it passes 0.
 */
export function drawTile(ctx: Ctx, type: TileType, px: number, py: number, T: number, stock = 3) {
  if (type === '.') return;
  const [top, front] = COLORS[type] ?? COLORS.C;
  const topH = T * TOP;
  roundRect(ctx, px + 1, py + topH - 4, T - 2, T - topH + 3, 4, front, INK);
  roundRect(ctx, px + 1, py + 1, T - 2, topH - 2, 5, top, INK);
  const cx = px + T / 2, cy = itemY(py, T);
  const s = T * 0.62;

  switch (type) {
    case 'D': case 'B': case 'S': case 'L': {
      // A crate with slats, and what is inside on top.
      ctx.strokeStyle = 'rgba(60,35,15,0.45)';
      ctx.lineWidth = 2;
      for (const f of [0.3, 0.55]) {
        ctx.beginPath();
        ctx.moveTo(px + 4, py + topH * f + 6);
        ctx.lineTo(px + T - 4, py + topH * f + 6);
        ctx.stroke();
      }
      if (type === 'D') { drawRawDough(ctx, cx - s * 0.18, cy, s * 0.7); drawRawDough(ctx, cx + s * 0.2, cy + 2, s * 0.7); }
      if (type === 'B') drawRawBeans(ctx, cx, cy, s * 1.05);
      if (type === 'S') drawSesame(ctx, cx, cy, s * 0.95);
      if (type === 'L' && stock) drawStack(ctx, px, py, T, stock, false, false);
      return;
    }
    case 'R': {
      // A steel tray where dirty plates come back.
      roundRect(ctx, px + T * 0.1, py + T * 0.1, T * 0.8, topH * 0.8, 6, '#dfe5ea', '#5f6b76');
      ctx.strokeStyle = 'rgba(95,107,118,0.6)';
      ctx.lineWidth = 1.5;
      for (const f of [0.35, 0.55]) {
        ctx.beginPath();
        ctx.moveTo(px + T * 0.18, py + topH * f + 4);
        ctx.lineTo(px + T * 0.82, py + topH * f + 4);
        ctx.stroke();
      }
      if (stock) drawStack(ctx, px, py, T, stock, true, false);
      return;
    }
    case 'W': {
      // Sink: a blue basin with a tap.
      roundRect(ctx, px + T * 0.12, py + T * 0.16, T * 0.76, topH * 0.72, 8, '#8fc9ec', '#3c6f91');
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      for (const [dx, dy, r] of [[0.3, 0.45, 0.05], [0.62, 0.55, 0.06], [0.45, 0.3, 0.04]]) {
        ctx.beginPath();
        ctx.arc(px + T * dx, py + T * dy, T * r, 0, Math.PI * 2);
        ctx.fill();
      }
      roundRect(ctx, px + T * 0.44, py + T * 0.02, T * 0.12, T * 0.18, 3, '#9aa3ad', INK);
      return;
    }
    case 'M': {
      // Cutting board: a pale board with a handle and a wooden masher on it.
      roundRect(ctx, px + T * 0.1, py + T * 0.14, T * 0.68, topH * 0.76, 6, '#f3dcae', '#8a5a2b');
      roundRect(ctx, px + T * 0.78, py + T * 0.36, T * 0.14, T * 0.18, 4, '#f3dcae', '#8a5a2b');
      ctx.beginPath();
      ctx.arc(px + T * 0.85, py + T * 0.45, T * 0.03, 0, Math.PI * 2);
      ctx.fillStyle = '#8a5a2b';
      ctx.fill();
      // Masher: a handle and a round head with holes.
      ctx.save();
      ctx.translate(px + T * 0.62, py + T * 0.24);
      ctx.rotate(0.6);
      roundRect(ctx, -T * 0.035, 0, T * 0.07, T * 0.3, 3, '#a8743c', INK);
      ctx.restore();
      ctx.beginPath();
      ctx.ellipse(px + T * 0.42, py + T * 0.2, T * 0.12, T * 0.06, 0.6, 0, Math.PI * 2);
      ctx.fillStyle = '#b8bec6';
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = INK;
      ctx.stroke();
      return;
    }
    case 'K': {
      // Kneading board: a wooden board dusted with flour, a rolling pin on top.
      roundRect(ctx, px + T * 0.1, py + T * 0.14, T * 0.8, topH * 0.76, 6, '#d8a868', '#8a5a2b');
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (const [dx, dy, r] of [[0.3, 0.35, 0.07], [0.62, 0.5, 0.09], [0.42, 0.62, 0.05], [0.72, 0.3, 0.04]]) {
        ctx.beginPath();
        ctx.arc(px + T * dx, py + T * dy, T * r, 0, Math.PI * 2);
        ctx.fill();
      }
      roundRect(ctx, px + T * 0.2, py + T * 0.04, T * 0.6, T * 0.1, T * 0.05, '#f0c890', INK);
      return;
    }
    case 'P': {
      // Stove burner.
      ctx.beginPath();
      ctx.arc(cx, cy, T * 0.34, 0, Math.PI * 2);
      ctx.strokeStyle = '#e8743b';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, T * 0.22, 0, Math.PI * 2);
      ctx.strokeStyle = '#8b8f99';
      ctx.stroke();
      return;
    }
    case 'O': {
      // Window frame with an awning; Auntie is drawn in it each frame.
      roundRect(ctx, px + T * 0.08, py + T * 0.08, T * 0.84, topH * 0.84, 6, '#fff3cf', INK);
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = i % 2 ? '#ffffff' : '#e8505b';
        ctx.fillRect(px + T * 0.08 + i * T * 0.21, py + T * 0.08, T * 0.21, T * 0.12);
      }
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(px + T * 0.08, py + T * 0.08, T * 0.84, T * 0.12);
      return;
    }
    case 'X': {
      ctx.beginPath();
      ctx.arc(cx, cy, T * 0.32, 0, Math.PI * 2);
      ctx.fillStyle = '#2f6b45';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, T * 0.22, 0, Math.PI * 2);
      ctx.fillStyle = '#1c3d28';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - T * 0.1, cy - T * 0.1);
      ctx.lineTo(cx + T * 0.1, cy + T * 0.1);
      ctx.moveTo(cx + T * 0.1, cy - T * 0.1);
      ctx.lineTo(cx - T * 0.1, cy + T * 0.1);
      ctx.stroke();
      return;
    }
  }
}

/**
 * A pile of `n` plates on the plate stack (clean) or the dirty-plate spot,
 * plus a number badge, so the count never relies on the picture alone.
 */
export function drawStack(ctx: Ctx, px: number, py: number, T: number, n: number, dirty: boolean, badge = true) {
  const cx = px + T / 2, cy = itemY(py, T);
  const s = T * 0.62;
  const shown = Math.min(4, n);
  for (let i = 0; i < shown; i++) {
    const y = cy + s * 0.12 - i * s * 0.1;
    if (dirty) drawDirtyPlate(ctx, cx, y, s * 0.95);
    else drawPlate(ctx, cx, y, s * 0.95);
  }
  // Clean plates always show a count (0 = red warning); dirty plates only when there are some.
  if (!badge || (dirty && n === 0)) return;
  const bx = px + T * 0.8, by = py + T * 0.22, r = T * 0.22;
  ctx.beginPath();
  ctx.arc(bx, by, r, 0, Math.PI * 2);
  ctx.fillStyle = n > 0 || dirty ? '#ffffff' : '#e8303a';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = n > 0 || dirty ? INK : '#ffffff';
  ctx.font = `900 ${Math.round(r * 1.35)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(n), bx, by + 1);
}

/** The whole static kitchen (floor + stations), drawn once per size. */
export function drawStatic(ctx: Ctx, m: KitchenMap, T: number) {
  ctx.fillStyle = '#f6e7cf';
  ctx.fillRect(0, 0, m.w * T, m.h * T);
  for (let y = 0; y < m.h; y++) {
    for (let x = 0; x < m.w; x++) {
      if (m.at(x, y) !== '.') continue;
      ctx.fillStyle = (x + y) % 2 ? '#fbeedb' : '#f3dfc2';
      ctx.fillRect(x * T, y * T, T, T);
    }
  }
  // Plates on L / R change, so the engine draws them every frame (stock 0 here).
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) drawTile(ctx, m.at(x, y)!, x * T, y * T, T, 0);
}

export type PotLook = 'cooking' | 'ready' | 'warn' | 'spoiled';

export function drawPot(ctx: Ctx, cx: number, cy: number, T: number, pot: Pot | undefined, look: PotLook | null, p: number, now: number) {
  let shake = 0;
  if (look === 'warn') shake = Math.sin(now / 30) * 1.5;
  const x = cx + shake;
  const r = T * 0.36;
  // Handles + pot.
  ctx.fillStyle = '#2b2f38';
  ctx.fillRect(x - r - T * 0.08, cy - T * 0.04, T * 0.1, T * 0.08);
  ctx.fillRect(x + r - T * 0.02, cy - T * 0.04, T * 0.1, T * 0.08);
  ctx.beginPath();
  ctx.arc(x, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#9aa3ad';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, cy, r * 0.82, 0, Math.PI * 2);
  ctx.fillStyle = look === 'spoiled' ? '#6c705f' : '#bfe3f5';
  ctx.fill();
  if (!pot || !look) {
    // Gentle bubbles in plain water.
    const b = (now / 600) % 1;
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath();
    ctx.arc(x - r * 0.3, cy + r * 0.2 - b * r * 0.4, 2, 0, Math.PI * 2);
    ctx.arc(x + r * 0.25, cy - r * 0.1 + b * r * 0.3, 1.5, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const s = T * 0.62;
  if (look === 'cooking') {
    drawBalls(ctx, x, cy + T * 0.04, s * 0.9, 0.45); // sunk, pale
    drawRing(ctx, x, cy, r + 3, p, '#ff8a2a');
  } else if (look === 'spoiled') {
    drawSludge(ctx, x, cy, s);
    // Smoke puffs rising.
    for (let i = 0; i < 3; i++) {
      const f = ((now / 1400) + i / 3) % 1;
      ctx.fillStyle = `rgba(110,110,110,${0.55 * (1 - f)})`;
      ctx.beginPath();
      ctx.arc(x + Math.sin(f * 6 + i) * T * 0.12, cy - T * 0.2 - f * T * 0.5, T * (0.08 + f * 0.1), 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    drawBalls(ctx, x, cy - T * 0.02 + Math.sin(now / 250) * 1.2, s * 0.95); // floating
    if (look === 'warn') {
      const on = Math.floor(now / 150) % 2 === 0;
      ctx.beginPath();
      ctx.arc(x, cy, r + 3, 0, Math.PI * 2);
      ctx.strokeStyle = on ? '#e8303a' : '#ffd23f';
      ctx.lineWidth = 5;
      ctx.stroke();
      drawWarning(ctx, x + r * 0.85, cy - r * 0.85, T * 0.17, on);
    } else {
      drawRing(ctx, x, cy, r + 3, 1 - p, '#27ae60');
      drawCheck(ctx, x + r * 0.85, cy - r * 0.85, T * 0.14);
    }
  }
  if (look !== 'spoiled') drawBadge(ctx, x - r * 0.75, cy - r * 0.9, s * 0.85, pot, true);
}

export type AuntieMood = 'calm' | 'happy' | 'cross';

/** Auntie's face in the serving window (an original character: bun, glasses, rosy cheeks). */
export function drawAuntie(ctx: Ctx, px: number, py: number, T: number, mood: AuntieMood, now: number) {
  const cx = px + T / 2;
  const cy = py + T * 0.48 + (mood === 'happy' ? Math.sin(now / 80) * 1.5 : 0);
  const r = T * 0.22;
  // Hair bun + hair.
  ctx.fillStyle = '#3a2b2b';
  ctx.beginPath();
  ctx.arc(cx, cy - r * 1.05, r * 0.45, 0, Math.PI * 2);
  ctx.arc(cx, cy - r * 0.2, r * 1.08, Math.PI, 0);
  ctx.fill();
  // Face.
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#f7d2b0';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = INK;
  ctx.stroke();
  // Cheeks.
  ctx.fillStyle = mood === 'cross' ? '#f08a8a' : '#f6a8a0';
  ctx.beginPath();
  ctx.arc(cx - r * 0.55, cy + r * 0.25, r * 0.18, 0, Math.PI * 2);
  ctx.arc(cx + r * 0.55, cy + r * 0.25, r * 0.18, 0, Math.PI * 2);
  ctx.fill();
  // Round glasses.
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(cx - r * 0.38, cy - r * 0.12, r * 0.25, 0, Math.PI * 2);
  ctx.moveTo(cx + r * 0.63, cy - r * 0.12);
  ctx.arc(cx + r * 0.38, cy - r * 0.12, r * 0.25, 0, Math.PI * 2);
  ctx.moveTo(cx - r * 0.13, cy - r * 0.12);
  ctx.lineTo(cx + r * 0.13, cy - r * 0.12);
  ctx.stroke();
  // Eyebrows when cross.
  if (mood === 'cross') {
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.6, cy - r * 0.55);
    ctx.lineTo(cx - r * 0.2, cy - r * 0.42);
    ctx.moveTo(cx + r * 0.6, cy - r * 0.55);
    ctx.lineTo(cx + r * 0.2, cy - r * 0.42);
    ctx.stroke();
  }
  // Mouth.
  ctx.beginPath();
  if (mood === 'happy') ctx.arc(cx, cy + r * 0.3, r * 0.3, 0.1 * Math.PI, 0.9 * Math.PI);
  else if (mood === 'cross') ctx.arc(cx, cy + r * 0.62, r * 0.25, 1.15 * Math.PI, 1.85 * Math.PI);
  else { ctx.moveTo(cx - r * 0.2, cy + r * 0.45); ctx.lineTo(cx + r * 0.2, cy + r * 0.45); }
  ctx.lineWidth = 2;
  ctx.stroke();
}

/** The yellow outline on the tile I face. */
export function drawHighlight(ctx: Ctx, px: number, py: number, T: number, now: number, ok: boolean) {
  const pulse = 0.6 + 0.4 * Math.sin(now / 160);
  ctx.save();
  ctx.lineWidth = 4;
  ctx.strokeStyle = ok ? `rgba(255,214,0,${pulse})` : `rgba(255,255,255,${pulse})`;
  ctx.beginPath();
  ctx.roundRect(px + 2, py + 2, T - 4, T - 4, 6);
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = INK;
  ctx.beginPath();
  ctx.roundRect(px + 4.5, py + 4.5, T - 9, T - 9, 5);
  ctx.stroke();
  ctx.restore();
}

/** Thin progress bar under a station (kneading). */
export function drawWorkBar(ctx: Ctx, px: number, py: number, T: number, p: number, active: boolean) {
  const w = T * 0.8, h = 7;
  const x = px + T * 0.1, y = py + T * TOP - h - 2;
  roundRect(ctx, x, y, w, h, 3, '#ffffff', INK);
  roundRect(ctx, x + 1, y + 1, Math.max(0, (w - 2) * p), h - 2, 2, active ? '#27ae60' : '#f2a900');
}

/** Practice: a big bouncing arrow pointing at the next station. */
export function drawGuideArrow(ctx: Ctx, px: number, py: number, T: number, now: number) {
  const bob = Math.sin(now / 180) * T * 0.08;
  const up = py < T * 0.5; // top row: draw it below, pointing up
  const cx = px + T / 2;
  const tip = up ? py + T + T * 0.05 - bob : py - T * 0.05 + bob;
  const dir = up ? 1 : -1; // the arrow body goes this way from the tip
  ctx.save();
  // Pulsing ring around the station.
  ctx.lineWidth = 4;
  ctx.strokeStyle = `rgba(232,48,58,${0.55 + 0.45 * Math.sin(now / 160)})`;
  ctx.beginPath();
  ctx.roundRect(px - 1, py - 1, T + 2, T + 2, 8);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, tip);
  ctx.lineTo(cx - T * 0.28, tip + dir * T * 0.3);
  ctx.lineTo(cx - T * 0.11, tip + dir * T * 0.3);
  ctx.lineTo(cx - T * 0.11, tip + dir * T * 0.62);
  ctx.lineTo(cx + T * 0.11, tip + dir * T * 0.62);
  ctx.lineTo(cx + T * 0.11, tip + dir * T * 0.3);
  ctx.lineTo(cx + T * 0.28, tip + dir * T * 0.3);
  ctx.closePath();
  ctx.fillStyle = '#e8303a';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  ctx.restore();
}
