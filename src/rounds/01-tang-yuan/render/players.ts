// Drawing the cooks: a round body in the player's colour, a chef hat, their
// icon (so colour is never the only clue), their name, and what they hold.
import type { Item } from '../logic/types';
import { drawItem, type Ctx } from './items';

const INK = '#3b2a20';

export interface CookLook {
  x: number; // px, centre
  y: number;
  fx: number; // facing, unit vector
  fy: number;
  T: number; // tile size
  color: string;
  icon: string;
  name: string;
  me: boolean;
  held?: Item;
  shake: number; // px, for "can't do that"
  working: boolean;
  offline?: boolean;
}

export function drawCook(ctx: Ctx, c: CookLook, now: number) {
  const { T } = c;
  const x = c.x + c.shake;
  const y = c.y;
  const r = T * 0.3;
  ctx.save();
  if (c.offline) ctx.globalAlpha = 0.45;
  // Shadow (a plain ellipse, no blur).
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.75, r * 0.95, r * 0.4, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(60,40,20,0.22)';
  ctx.fill();
  // Arms reach toward the facing direction.
  const hx = x + c.fx * r * 1.05, hy = y + c.fy * r * 1.05;
  const bob = c.working ? Math.sin(now / 70) * 2 : 0;
  // Body.
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = c.color;
  ctx.fill();
  ctx.lineWidth = c.me ? 3 : 2;
  ctx.strokeStyle = c.me ? '#ffffff' : INK;
  ctx.stroke();
  if (c.me) {
    ctx.beginPath();
    ctx.arc(x, y, r + 2.5, 0, Math.PI * 2);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }
  // Chef hat (puffy white), shifted a little away from the facing side.
  const hatX = x - c.fx * r * 0.25, hatY = y - c.fy * r * 0.25 - r * 0.15;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(hatX, hatY, r * 0.55, 0, Math.PI * 2);
  ctx.arc(hatX - r * 0.35, hatY + r * 0.1, r * 0.32, 0, Math.PI * 2);
  ctx.arc(hatX + r * 0.35, hatY + r * 0.1, r * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  // Icon on the hat.
  ctx.fillStyle = c.color;
  ctx.font = `900 ${Math.round(r * 0.8)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(c.icon, hatX, hatY + 1);
  // Hands.
  ctx.fillStyle = '#f7d2b0';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(hx - c.fy * side * r * 0.45, hy + c.fx * side * r * 0.45 + bob, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }
  // What they hold, in front of them.
  if (c.held) drawItem(ctx, c.held, x + c.fx * r * 1.15, y + c.fy * r * 1.15 - 2, T * 0.56);
  // Name tag above.
  const label = c.name.length > 9 ? `${c.name.slice(0, 8)}…` : c.name;
  ctx.font = `800 13px system-ui, sans-serif`;
  const w = ctx.measureText(label).width + 8;
  const ty = y - r - 12;
  ctx.fillStyle = c.me ? INK : 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.roundRect(x - w / 2, ty - 8, w, 16, 6);
  ctx.fill();
  ctx.fillStyle = c.me ? '#ffffff' : INK;
  ctx.fillText(label, x, ty + 0.5);
  ctx.restore();
}
