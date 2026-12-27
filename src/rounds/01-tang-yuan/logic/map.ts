// Reading the kitchen map: tile letters, neighbours and helpers.
import type { TileKey } from './types';

// D dough, B red bean, S sesame, L plates (all storage), K kneading board,
// M cutting board, C counter, P cooker, O serving window, X trash,
// R dirty-plate spot, W sink, . floor
export type TileType = 'D' | 'B' | 'S' | 'L' | 'K' | 'M' | 'P' | 'C' | 'O' | 'X' | 'R' | 'W' | '.';

export const key = (x: number, y: number): TileKey => `${x}_${y}`;
export function unkey(k: TileKey): [number, number] {
  const [x, y] = k.split('_').map(Number);
  return [x, y];
}

/** Map rows from content ("C D B ...") to compact rows ("CDB..."). */
export function compactMap(rows: string[]): string[] {
  return rows.map((r) => r.replace(/\s+/g, ''));
}

export interface KitchenMap {
  rows: string[];
  w: number;
  h: number;
  at(x: number, y: number): TileType | null; // null = outside
  type(k: TileKey): TileType | null;
  isFloor(x: number, y: number): boolean;
  /** Every tile of one type, top-left first. */
  all(t: TileType): TileKey[];
  /** Station tiles that have a floor tile next to them (so a player can use them). */
  reachable(k: TileKey): boolean;
}

const cache = new Map<string, KitchenMap>();

export function readMap(rows: string[]): KitchenMap {
  const id = rows.join('/');
  const hit = cache.get(id);
  if (hit) return hit;
  const h = rows.length;
  const w = rows[0]?.length ?? 0;
  const at = (x: number, y: number) => (y < 0 || y >= h || x < 0 || x >= w ? null : (rows[y][x] as TileType));
  const isFloor = (x: number, y: number) => at(x, y) === '.';
  const m: KitchenMap = {
    rows, w, h, at, isFloor,
    type: (k) => { const [x, y] = unkey(k); return at(x, y); },
    all(t) {
      const out: TileKey[] = [];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (at(x, y) === t) out.push(key(x, y));
      return out;
    },
    reachable(k) {
      const [x, y] = unkey(k);
      return isFloor(x + 1, y) || isFloor(x - 1, y) || isFloor(x, y + 1) || isFloor(x, y - 1);
    },
  };
  cache.set(id, m);
  return m;
}
