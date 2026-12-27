// Walking around the kitchen and working out which tile a player faces.
// Positions are in tiles: (2.5, 1.5) is the middle of tile column 2, row 1.
import { key, type KitchenMap } from '../logic/map';
import type { TileKey } from '../logic/types';

export const PLAYER_R = 0.3; // player radius in tiles

function blocked(m: KitchenMap, x: number, y: number, r: number): boolean {
  const x0 = Math.floor(x - r), x1 = Math.floor(x + r);
  const y0 = Math.floor(y - r), y1 = Math.floor(y + r);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (!m.isFloor(tx, ty)) return true;
  return false;
}

/** Move by (dx, dy) tiles, sliding along counters. Players never block each other. */
export function moveIn(m: KitchenMap, x: number, y: number, dx: number, dy: number, r = PLAYER_R): { x: number; y: number } {
  let nx = x + dx;
  if (dx !== 0 && blocked(m, nx, y, r)) nx = dx > 0 ? Math.floor(x + r + dx) - r - 1e-4 : Math.floor(x - r + dx) + 1 + r + 1e-4;
  if (blocked(m, nx, y, r)) nx = x;
  let ny = y + dy;
  if (dy !== 0 && blocked(m, nx, ny, r)) ny = dy > 0 ? Math.floor(y + r + dy) - r - 1e-4 : Math.floor(y - r + dy) + 1 + r + 1e-4;
  if (blocked(m, nx, ny, r)) ny = y;
  return { x: nx, y: ny };
}

/**
 * The tile a player at (x, y) looking along (fx, fy) would use: the station
 * straight ahead, else the one the facing points at diagonally.
 * `overflow` is the floor spot with dropped things (only if it has any).
 */
export function facingTile(m: KitchenMap, x: number, y: number, fx: number, fy: number, overflow: TileKey | null): TileKey | null {
  const cx = Math.floor(x), cy = Math.floor(y);
  if (overflow && key(cx, cy) === overflow) return overflow;
  const station = (tx: number, ty: number) => {
    const t = m.at(tx, ty);
    return t && t !== '.' ? key(tx, ty) : null;
  };
  const horizontal = Math.abs(fx) >= Math.abs(fy);
  const ahead = horizontal ? [cx + Math.sign(fx || 1), cy] : [cx, cy + Math.sign(fy || 1)];
  const k1 = station(ahead[0], ahead[1]);
  if (k1) return k1;
  if (overflow && key(ahead[0], ahead[1]) === overflow) return overflow;
  const k2 = station(Math.floor(x + fx * 0.8), Math.floor(y + fy * 0.8));
  if (k2) return k2;
  const side = horizontal ? fy : fx;
  if (Math.abs(side) > 0.3) {
    const k3 = horizontal ? station(cx, cy + Math.sign(side)) : station(cx + Math.sign(side), cy);
    if (k3) return k3;
  }
  return null;
}

/** Floor tiles next to a station (where to stand to use it). */
export function standSpots(m: KitchenMap, tx: number, ty: number): [number, number][] {
  return ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const)
    .map(([dx, dy]) => [tx + dx, ty + dy] as [number, number])
    .filter(([x, y]) => m.isFloor(x, y));
}

/** Shortest walk over floor tiles (breadth first). Returns tile steps, excluding the start. */
export function findPath(m: KitchenMap, from: [number, number], goals: [number, number][]): [number, number][] | null {
  const goal = new Set(goals.map(([x, y]) => key(x, y)));
  const start = key(from[0], from[1]);
  if (goal.has(start)) return [];
  const prev = new Map<string, string>([[start, '']]);
  const queue: [number, number][] = [from];
  while (queue.length) {
    const [x, y] = queue.shift()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      const k = key(nx, ny);
      if (!m.isFloor(nx, ny) || prev.has(k)) continue;
      prev.set(k, key(x, y));
      if (goal.has(k)) {
        const path: [number, number][] = [];
        let cur = k;
        while (cur !== start) { const [px, py] = cur.split('_').map(Number); path.unshift([px, py]); cur = prev.get(cur)!; }
        return path;
      }
      queue.push([nx, ny]);
    }
  }
  return null;
}
