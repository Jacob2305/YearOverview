// Beach Day: pure logic (no React, no network), so it can be tested.
// - Shapes: pieces can be turned and flipped (every cooler is solvable with turns alone).
// - Coolers: cut a grid into pieces, so every cooler has a solution by construction.
// - solve(): an independent brute-force solver the tests use to double-check that.
// - Team progress: every player's cooler record, the team score and "everyone done".
import type { NetPlayer, RoundResult } from '../types';
import { makeRng, type Rng } from '../../ui/rng';

export type Cell = [number, number]; // [row, col]

export interface Piece {
  id: number;
  base: Cell[]; // shape at rotation 0, normalized to top-left = 0,0
  rot: number; // orientation: 0..3 quarter turns, 4..7 = flipped + (rot - 4) turns (see rotated)
  at: { r: number; c: number } | null; // top-left on the grid, or null = in the tray
  look: number; // index into content.pieces
}

export interface CoolerRules {
  cooler: { cols: number; rows: number };
  pieceSizeWeights: Record<number, number>;
  maxSingleCellPieces: number;
  pieces: readonly unknown[]; // the looks (only the count matters here)
}

// ---------- shapes ----------

/** Move a shape so its smallest row/col are 0. Keeps cell order (cell 0 carries the emoji). */
export function normalize(cells: Cell[]): Cell[] {
  const minR = Math.min(...cells.map((c) => c[0]));
  const minC = Math.min(...cells.map((c) => c[1]));
  return cells.map(([r, c]) => [r - minR, c - minC] as Cell);
}

/**
 * The shape in orientation `rot`: 0-3 = that many quarter turns,
 * 4-7 = flipped (mirrored left-right) first, then `rot - 4` quarter turns.
 */
export function rotated(base: Cell[], rot: number): Cell[] {
  const o = ((rot % 8) + 8) % 8;
  let cells = o >= 4 ? normalize(base.map(([r, c]) => [r, -c] as Cell)) : base;
  for (let i = 0; i < o % 4; i++) cells = normalize(cells.map(([r, c]) => [c, -r] as Cell));
  return cells;
}

/** One more quarter turn, keeping the flip. */
export const turnOnce = (rot: number) => (rot >= 4 ? 4 : 0) + ((rot % 4) + 1) % 4;

/** Mirror the shape left-right as it looks now. */
export const flipOnce = (rot: number) => (rot >= 4 ? 0 : 4) + (4 - (rot % 4)) % 4;

export function dims(cells: Cell[]) {
  return { h: Math.max(...cells.map((c) => c[0])) + 1, w: Math.max(...cells.map((c) => c[1])) + 1 };
}

// ---------- cooler generation (always solvable) ----------
// Cut the grid into pieces by "region growing": start at the first empty cell,
// grow a random blob of a chosen size, repeat. Tiny leftovers merge into neighbours.
// The cut itself is a solution, so a solution always exists.
export function partition(rows: number, cols: number, weights: Record<number, number>, rng: Rng): number[][] {
  const owner = new Array<number>(rows * cols).fill(-1);
  const regions: number[][] = [];
  const nbrs = (i: number) => {
    const r = Math.floor(i / cols), c = i % cols, out: number[] = [];
    if (r > 0) out.push(i - cols);
    if (r < rows - 1) out.push(i + cols);
    if (c > 0) out.push(i - 1);
    if (c < cols - 1) out.push(i + 1);
    return out;
  };
  const sizes = Object.entries(weights).map(([s, w]) => ({ s: Number(s), w }));
  const total = sizes.reduce((a, b) => a + b.w, 0);
  const pickSize = () => {
    let x = rng.next() * total;
    for (const { s, w } of sizes) if ((x -= w) < 0) return s;
    return 3;
  };

  for (let start = 0; start < rows * cols; start++) {
    if (owner[start] !== -1) continue;
    const id = regions.length, target = pickSize(), region = [start];
    owner[start] = id;
    while (region.length < target) {
      const frontier = [...new Set(region.flatMap(nbrs))].filter((n) => owner[n] === -1);
      if (frontier.length === 0) break;
      const n = rng.pick(frontier);
      owner[n] = id;
      region.push(n);
    }
    regions.push(region);
  }

  // Merge 1-2 cell regions into the smallest neighbour that keeps size <= 5.
  let changed = true;
  while (changed) {
    changed = false;
    for (let id = 0; id < regions.length; id++) {
      const reg = regions[id];
      if (reg.length === 0 || reg.length > 2) continue;
      const touching = [...new Set(reg.flatMap(nbrs).map((n) => owner[n]))].filter(
        (o) => o !== id && regions[o].length + reg.length <= 5,
      );
      if (touching.length === 0) continue;
      touching.sort((a, b) => regions[a].length - regions[b].length);
      const into = touching[0];
      for (const cell of reg) owner[cell] = into;
      regions[into].push(...reg);
      regions[id] = [];
      changed = true;
    }
  }
  return regions.filter((r) => r.length > 0);
}

/** Self-check: every cell in exactly one piece, pieces 1-5 cells and connected, few singles. */
export function isGoodPartition(regions: number[][], rows: number, cols: number, maxSingles: number) {
  const seen = new Array<number>(rows * cols).fill(0);
  for (const reg of regions) {
    if (reg.length < 1 || reg.length > 5) return false;
    for (const i of reg) seen[i]++;
    const set = new Set(reg), stack = [reg[0]], got = new Set([reg[0]]);
    while (stack.length) {
      const i = stack.pop()!;
      const r = Math.floor(i / cols), c = i % cols;
      const cand = [r > 0 ? i - cols : -1, r < rows - 1 ? i + cols : -1, c > 0 ? i - 1 : -1, c < cols - 1 ? i + 1 : -1];
      for (const n of cand) {
        if (n >= 0 && set.has(n) && !got.has(n)) { got.add(n); stack.push(n); }
      }
    }
    if (got.size !== reg.length) return false;
  }
  if (seen.some((n) => n !== 1)) return false;
  return regions.filter((r) => r.length === 1).length <= maxSingles;
}

/**
 * One player's cooler: the same on every phone for the same seed + key
 * (key = the player's id, so teammates can draw each other's coolers).
 */
export function makeCooler(c: CoolerRules, seed: string, key: string): Piece[] {
  const { rows, cols } = c.cooler;
  let s = `${seed}:beach:${key}`;
  let regions: number[][] = [];
  // Re-roll deterministically (seed + "!") until the self-check passes.
  for (let tries = 0; tries < 50; tries++) {
    regions = partition(rows, cols, c.pieceSizeWeights, makeRng(s));
    if (isGoodPartition(regions, rows, cols, c.maxSingleCellPieces)) break;
    s += '!';
  }
  const rng = makeRng(s + ':deal');
  const looks = rng.shuffle(c.pieces.map((_, i) => i));
  return rng.shuffle(regions).map((reg, i) => ({
    id: i,
    base: normalize(reg.map((cell) => [Math.floor(cell / cols), cell % cols] as Cell)),
    rot: rng.int(0, 3),
    at: null,
    look: looks[i % looks.length],
  }));
}

// ---------- independent solver (for the tests) ----------

/**
 * Can these shapes exactly fill a rows x cols grid, turning (not flipping) them?
 * Plain backtracking: fill the first empty cell with some unused piece.
 * Returns one solution (piece index -> rot + top-left), or null.
 */
export function solve(rows: number, cols: number, shapes: Cell[][]): { rot: number; r: number; c: number }[] | null {
  if (shapes.reduce((a, s) => a + s.length, 0) !== rows * cols) return null;
  const grid = new Array<boolean>(rows * cols).fill(false);
  const used = new Array<boolean>(shapes.length).fill(false);
  const out: { rot: number; r: number; c: number }[] = [];
  // Every distinct turn of each shape, with the cell that comes first in reading order.
  const turns = shapes.map((base) => {
    const seen = new Set<string>();
    const list: { rot: number; cells: Cell[]; first: Cell }[] = [];
    for (let rot = 0; rot < 4; rot++) {
      const cells = rotated(base, rot);
      const key = cells.map(([r, c]) => `${r},${c}`).sort().join(' ');
      if (seen.has(key)) continue;
      seen.add(key);
      const first = [...cells].sort((a, b) => a[0] - b[0] || a[1] - b[1])[0];
      list.push({ rot, cells, first });
    }
    return list;
  });
  const go = (): boolean => {
    const empty = grid.indexOf(false);
    if (empty < 0) return true;
    const er = Math.floor(empty / cols), ec = empty % cols;
    for (let i = 0; i < shapes.length; i++) {
      if (used[i]) continue;
      for (const t of turns[i]) {
        // put the turn's first cell on the empty cell
        const r0 = er - t.first[0], c0 = ec - t.first[1];
        const idx = t.cells.map(([r, c]) => (r + r0 >= 0 && r + r0 < rows && c + c0 >= 0 && c + c0 < cols ? (r + r0) * cols + c + c0 : -1));
        if (idx.some((k) => k < 0 || grid[k])) continue;
        for (const k of idx) grid[k] = true;
        used[i] = true;
        out[i] = { rot: t.rot, r: r0, c: c0 };
        if (go()) return true;
        for (const k of idx) grid[k] = false;
        used[i] = false;
      }
    }
    return false;
  };
  return go() ? out : null;
}

// ---------- team progress ----------

/**
 * One player's cooler, saved in the team's shared values (key = recordKey(id)).
 * s = one entry per piece id: [rot, row, col], row -1 = still in the tray.
 */
export interface CoolerRecord {
  n: string;   // name
  s: [number, number, number][];
  d: 0 | 1 | 2; // 0 = packing, 1 = packed, 2 = skipped
  f: number;   // squares filled
  t: number;   // squares in the cooler
}

export const recordKey = (playerId: string) => `c-${playerId.replace(/[^A-Za-z0-9_-]/g, '_')}`;

export function toRecord(name: string, pieces: Piece[], d: 0 | 1 | 2, total: number): CoolerRecord {
  return {
    n: name,
    s: pieces.map((p) => [p.rot, p.at ? p.at.r : -1, p.at ? p.at.c : -1]),
    d,
    f: pieces.reduce((a, p) => a + (p.at ? p.base.length : 0), 0),
    t: total,
  };
}

/** A teammate's cooler as it looks now: their pieces with their turns and places. */
export function piecesFrom(base: Piece[], rec: CoolerRecord | null | undefined): Piece[] {
  if (!rec?.s) return base;
  return base.map((p) => {
    const e = rec.s[p.id];
    if (!e) return p;
    return { ...p, rot: e[0], at: e[1] >= 0 ? { r: e[1], c: e[2] } : null };
  });
}

export interface PlayerRow { id: string; name: string; connected: boolean; rec: CoolerRecord | null }

/** Everyone who counts: online teammates, and anyone who started packing. */
export function teamRows(shared: Record<string, unknown>, teammates: readonly NetPlayer[]): PlayerRow[] {
  const rows: PlayerRow[] = teammates.map((m) => ({
    id: m.id, name: m.name, connected: m.connected, rec: (shared[recordKey(m.id)] as CoolerRecord | undefined) ?? null,
  }));
  return rows.filter((r) => r.connected || r.rec);
}

/** Every online teammate has packed or skipped their cooler. */
export function everyoneDone(rows: readonly PlayerRow[]): boolean {
  const online = rows.filter((r) => r.connected);
  return online.length > 0 && online.every((r) => !!r.rec?.d);
}

/** Team score: squares filled in all the team's coolers / all their squares. */
export function teamScore(rows: readonly PlayerRow[], coolerCells: number): number {
  if (!rows.length) return 0;
  const filled = rows.reduce((a, r) => a + Math.min(r.rec?.f ?? 0, coolerCells), 0);
  return Math.round((100 * filled) / (rows.length * coolerCells));
}

export function teamResult(rows: readonly PlayerRow[], coolerCells: number): RoundResult {
  const packed = rows.filter((r) => r.rec?.d === 1);
  return {
    score: teamScore(rows, coolerCells),
    detail: `${packed.length} of ${rows.length} coolers packed`,
    stats: { packed: packed.length, coolers: rows.length },
    awards: packed.slice(0, 6).map((r) => `🧊 Packed it: ${r.name}`.slice(0, 60)),
  };
}
