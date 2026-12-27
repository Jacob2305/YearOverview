// Small helpers shared by the trap files.
import type { Pt, Solid, TrapDef } from './types';

/** A number parameter of a trap, or the fallback. */
export function num(def: TrapDef, key: string, fallback: number): number {
  const v = def[key];
  return typeof v === 'number' ? v : fallback;
}

/** A text parameter of a trap, or the fallback. */
export function str(def: TrapDef, key: string, fallback: string): string {
  const v = def[key];
  return typeof v === 'string' ? v : fallback;
}

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Tree shape for a trap: the content can say, else picked from the id (so traps and decoys mix). */
export function treeKind(def: TrapDef, salt = 0): number {
  if (typeof def.kind === 'number') return def.kind;
  let h = salt;
  for (let i = 0; i < def.id.length; i++) h = (h * 31 + def.id.charCodeAt(i)) >>> 0;
  return h % 3;
}

/** How big a standing tree's trunk is for walking into (a standing tree blocks you). */
export const TRUNK_R = 16;

/** A standing tree you cannot walk through. */
export function trunk(x: number, y: number, r = TRUNK_R): Solid {
  return { x, y, r };
}

/** Lab hitboxes: outline a solid. */
export function debugSolid(g: CanvasRenderingContext2D, s: Solid, color = 'rgba(255,255,255,0.9)') {
  g.strokeStyle = color;
  g.lineWidth = 2;
  g.beginPath();
  if (s.x2 == null || s.y2 == null) g.arc(s.x, -s.y, s.r, 0, Math.PI * 2);
  else {
    g.lineWidth = s.r * 2;
    g.globalAlpha = 0.35;
    g.lineCap = 'round';
    g.moveTo(s.x, -s.y);
    g.lineTo(s.x2, -s.y2);
  }
  g.stroke();
  g.globalAlpha = 1;
  g.lineCap = 'butt';
}

/** Distance from p to the line piece (ax, ay)-(bx, by). */
export function segDist(p: Pt, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax, dy = by - ay;
  const l2 = dx * dx + dy * dy || 1;
  let t = ((p.x - ax) * dx + (p.y - ay) * dy) / l2;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(p.x - (ax + dx * t), p.y - (ay + dy * t));
}

/** A step of an animation on a loop: where `now` is inside a cycle of `period` ms. */
export function loopTime(now: number, period: number, offset = 0) {
  return (((now + offset) % period) + period) % period;
}

export function inRect(p: Pt, x0: number, y0: number, x1: number, y1: number): boolean {
  return p.x >= Math.min(x0, x1) && p.x <= Math.max(x0, x1) && p.y >= Math.min(y0, y1) && p.y <= Math.max(y0, y1);
}

export function near(p: Pt, x: number, y: number, r: number): boolean {
  const dx = p.x - x, dy = p.y - y;
  return dx * dx + dy * dy <= r * r;
}

/**
 * A tree falling over in fallMs, starting at `e` = 0 (no wind-up, no shake).
 * p: fall progress 0..1 (speeds up), impact: the moment it hits the ground.
 */
export function fall(e: number | null, fallMs: number) {
  if (e == null || e < 0) return { p: 0, impact: false };
  const t = clamp01(e / fallMs);
  return { p: t * t, impact: e >= fallMs - 60 && e <= fallMs + 120 };
}

/** Canvas rotation for a tree falling towards world angle `deg` (0 = right, 90 = up), at progress p. */
export function fallRotation(deg: number, p: number) {
  return ((90 - deg) * Math.PI / 180) * p;
}

/** Is p under a tree of length `len` lying from (x, y) towards world angle `deg`? */
export function underTree(p: Pt, x: number, y: number, deg: number, len: number, half: number): boolean {
  const a = (deg * Math.PI) / 180;
  const dx = p.x - x, dy = p.y - y;
  const along = dx * Math.cos(a) + dy * Math.sin(a);
  const across = -dx * Math.sin(a) + dy * Math.cos(a);
  return along >= -half && along <= len && Math.abs(across) <= half;
}

/** Debug: outline the zone of underTree. */
export function debugTree(g: CanvasRenderingContext2D, x: number, y: number, deg: number, len: number, half: number, color = 'rgba(255,60,60,0.9)') {
  const a = (deg * Math.PI) / 180;
  const c = Math.cos(a), s = Math.sin(a);
  const pts = [[-half, -half], [len, -half], [len, half], [-half, half]].map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]);
  g.strokeStyle = color;
  g.lineWidth = 2;
  g.beginPath();
  pts.forEach(([px, py], i) => (i ? g.lineTo(px, -py) : g.moveTo(px, -py)));
  g.closePath();
  g.stroke();
}

/** Debug: outline a world rectangle (y up). */
export function debugRect(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, color = 'rgba(255,60,60,0.9)') {
  g.strokeStyle = color;
  g.lineWidth = 2;
  g.strokeRect(Math.min(x0, x1), -Math.max(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0));
}

export function debugCircle(g: CanvasRenderingContext2D, x: number, y: number, r: number, color = 'rgba(255,60,60,0.9)') {
  g.strokeStyle = color;
  g.lineWidth = 2;
  g.beginPath();
  g.arc(x, -y, r, 0, Math.PI * 2);
  g.stroke();
}

/** Box around a tree of height h lying in any direction from (x, y). */
export function treeBox(x: number, y: number, h: number): [number, number, number, number] {
  return [x - h - 40, y - h - 40, x + h + 40, y + h + 40];
}
