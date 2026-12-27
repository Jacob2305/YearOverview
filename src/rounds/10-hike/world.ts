// The fixed world built from content.ts: the trail (main path, branches and
// the practice area), the decoration (grass, flowers, rocks, bushes), the
// placed traps.
// Built once per content object and reused.
import type { HikeContent } from './content';
import type { TrapDef, TrapType } from './traps/types';
import { trapTypes } from './traps';
import { makeRng } from '../../ui/rng';
import { bestSeg, constrain, makeSegs, type Seg } from './engine/collisions';

export class Trail {
  readonly main: Seg[];
  readonly branches: Seg[][];
  readonly practice: Seg[];
  readonly play: Seg[]; // main + branches (where hikers can walk in the real climb)
  readonly all: Seg[];
  readonly length: number; // main path, start to summit

  constructor(c: HikeContent) {
    this.main = makeSegs(c.paths.main);
    this.branches = c.paths.branches.map((b) => makeSegs(b.points));
    this.practice = makeSegs(c.paths.practice);
    this.play = [...this.main, ...this.branches.flat()];
    this.all = [...this.play, ...this.practice];
    const last = this.main[this.main.length - 1];
    this.length = last.s0 + last.len;
  }

  /** Keep a hiker of radius r on the trail (practice area or the real trail). */
  constrain(x: number, y: number, r: number, practice: boolean) {
    return constrain(practice ? this.practice : this.play, x, y, r);
  }

  /** How far along the main path a point is (on a branch: where the branch leaves). */
  progress(x: number, y: number): number {
    const m = bestSeg(this.main, x, y, 0);
    if (m.seg && m.p && m.over <= 4) return m.seg.s0 + m.p.t * m.seg.len;
    // On a branch (or squeezed at a joint): use where the branch starts.
    for (const b of this.branches) {
      const bb = bestSeg(b, x, y, 0);
      if (bb.over <= 4) {
        const start = bestSeg(this.main, b[0].ax, b[0].ay, 0);
        return start.seg ? start.seg.s0 + start.p!.t * start.seg.len : 0;
      }
    }
    return m.seg && m.p ? m.seg.s0 + m.p.t * m.seg.len : 0;
  }

  /** The point on the main path at distance s, and its direction. */
  pointAt(s: number) {
    const segs = this.main;
    let sg = segs[segs.length - 1];
    for (const x of segs) if (s < x.s0 + x.len) { sg = x; break; }
    const t = Math.max(0, Math.min(1, (s - sg.s0) / sg.len));
    return {
      x: sg.ax + (sg.bx - sg.ax) * t, y: sg.ay + (sg.by - sg.ay) * t,
      dx: (sg.bx - sg.ax) / sg.len, dy: (sg.by - sg.ay) / sg.len,
      r: sg.ar + (sg.br - sg.ar) * t,
    };
  }

  /** Distance from a point to the trail's edge (negative = on the trail). */
  edgeDistance(x: number, y: number) {
    return bestSeg(this.all, x, y, 0).over;
  }

  get summit() {
    const l = this.main[this.main.length - 1];
    return { x: l.bx, y: l.by };
  }
}

/** A bit of decoration. Never blocks anyone. kind: 0 grass tuft, 1 flower, 2 boulder, 3 bush. */
export interface Decor { x: number; y: number; kind: number; size: number; v: number }

export interface PlacedTrap {
  def: TrapDef;
  type: TrapType;
  box: [number, number, number, number];
  trig: { x: number; y: number; r: number };
  sortY: number;
  rearm: number; // re-arming traps: one go + content.rearmMs, in ms (0 = not a re-arming trap)
  reset: number; // the other proximity traps: back to new this long after they went off (0 = never)
}

/**
 * ms since the latest go of a trap (null = looks new / never went off).
 * `at` = when that go started. A once trap that has reset looks new again.
 */
export function trapElapsed(t: PlacedTrap, at: number | null | undefined, now: number): number | null {
  if (at == null) return null;
  const e = now - at;
  return t.rearm === 0 && t.reset > 0 && e >= t.reset ? null : e;
}

/** Can a trap be set off again (never went off, re-armed, or reset)? */
export function trapReady(t: PlacedTrap, e: number | null) {
  return e == null || (t.rearm > 0 && e >= t.rearm);
}

/** A checkpoint: where a hiker comes back after dying, once they walked past it. */
export interface Checkpoint { x: number; y: number; r: number; s: number; restStop: number } // restStop: 1, 2... or 0 (a small flag)

/** Where a checkpoint's little flag stands: beside the path, next to the spot you come back to. */
export const flagSpot = (cp: { x: number; y: number }) => ({ x: cp.x + 70, y: cp.y + 30 });

export interface World {
  trail: Trail;
  decorCells: Map<string, Decor[]>; // decoration, bucketed for quick culling
  cell: number;
  traps: PlacedTrap[];
  practiceTraps: PlacedTrap[];
  stopS: number[]; // distance along the trail of each rest stop
  checkpoints: Checkpoint[]; // rest stops + the small checkpoint flags, in trail order (index + 1 = checkpoint number)
  length: number;
}

function place(def: TrapDef, rearmMs: number, resetMs: number): PlacedTrap {
  const type = trapTypes[def.type];
  if (!type) throw new Error(`Hike: unknown trap type "${def.type}" (add it to traps/index.ts)`);
  const trig = type.trigger?.(def) ?? { x: def.triggerX ?? def.x, y: def.triggerY ?? def.y, r: def.triggerRadius ?? 80 };
  // A re-arming trap is ready again rearmMs after its move is over.
  const go = type.goMs?.(def) ?? 0;
  const reset = typeof def.resetMs === 'number' ? def.resetMs : resetMs;
  return { def, type, box: type.box(def), trig, sortY: type.sortY?.(def) ?? def.y, rearm: go > 0 ? go + rearmMs : 0, reset };
}

const cache = new WeakMap<HikeContent, World>();
const CELL = 256;

export function getWorld(c: HikeContent): World {
  const hit = cache.get(c);
  if (hit) return hit;
  const trail = new Trail(c);
  const traps = c.traps.filter((d) => trapTypes[d.type]).map((d) => place(d, c.rearmMs, c.onceResetMs));
  const practiceTraps = c.practiceTraps.filter((d) => trapTypes[d.type]).map((d) => place(d, c.rearmMs, c.onceResetMs));

  // Decoration: a jittered grid, the same for everyone. Mostly up on the
  // grass plateau, a few small tufts and flowers along the path edges.
  // There are NO background trees: every tree in the game is part of a trap
  // or a decoy.
  // Keep it off traps: their own clear spots, where they stand, and any tree they have.
  const avoid = [...traps, ...practiceTraps].flatMap((t) => {
    const out = [...(t.type.clear?.(t.def) ?? []), { x: t.def.x, y: t.def.y, r: 56 }];
    if (typeof t.def.treeX === 'number' && typeof t.def.treeY === 'number') out.push({ x: t.def.treeX, y: t.def.treeY, r: 56 });
    return out;
  });
  for (const cs of c.restStops) avoid.push({ x: cs.x, y: cs.y, r: 150 });
  for (const f of c.checkpointFlags) avoid.push({ ...flagSpot(f), r: 45 });
  for (const s of c.signs) avoid.push({ x: s.x, y: s.y, r: 50 });
  avoid.push({ x: trail.summit.x, y: trail.summit.y, r: 110 });
  const rng = makeRng('hike-decor');
  const d = c.decor;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const sg of trail.all) {
    x0 = Math.min(x0, sg.ax, sg.bx); y0 = Math.min(y0, sg.ay, sg.by);
    x1 = Math.max(x1, sg.ax, sg.bx); y1 = Math.max(y1, sg.ay, sg.by);
  }
  const pad = d.depth + 100;
  const decorCells = new Map<string, Decor[]>();
  for (let gy = y0 - pad; gy < y1 + pad; gy += d.spacing) {
    for (let gx = x0 - pad; gx < x1 + pad; gx += d.spacing) {
      const x = gx + (rng.next() - 0.5) * d.spacing * 0.9, y = gy + (rng.next() - 0.5) * d.spacing * 0.9;
      const roll = rng.next(), size = 0.75 + rng.next() * 0.5, v = rng.int(0, 3);
      const edge = trail.edgeDistance(x, y);
      let kind = -1;
      if (edge > 34 && edge < d.depth) {
        // Up on the plateau (34 keeps it off the cliff face).
        if (roll < d.plateau) {
          const r = rng.next();
          kind = r < 0.5 ? 0 : r < 0.68 ? 1 : r < 0.84 ? 2 : 3;
        }
      } else if (edge > -18 && edge < -5 && roll < d.pathEdge) {
        kind = rng.next() < 0.7 ? 0 : 1; // only flat things on the walkway
      }
      if (kind < 0) continue;
      if (avoid.some((a) => Math.hypot(a.x - x, a.y - y) < a.r)) continue;
      const key = `${Math.floor(x / CELL)},${Math.floor(y / CELL)}`;
      let list = decorCells.get(key);
      if (!list) decorCells.set(key, (list = []));
      list.push({ x, y, kind, size, v });
    }
  }
  const stopS = c.restStops.map((cs) => trail.progress(cs.x, cs.y));
  const checkpoints: Checkpoint[] = [
    ...c.restStops.map((cs, i) => ({ x: cs.x, y: cs.y, r: 220, s: stopS[i], restStop: i + 1 })),
    ...c.checkpointFlags.map((f) => ({ x: f.x, y: f.y, r: c.checkpointRadius, s: trail.progress(f.x, f.y), restStop: 0 })),
  ].sort((a, b) => a.s - b.s);
  const w: World = { trail, decorCells, cell: CELL, traps, practiceTraps, stopS, checkpoints, length: trail.length };
  cache.set(c, w);
  return w;
}

/** Decoration inside a world box. */
export function decorIn(w: World, x0: number, y0: number, x1: number, y1: number, out: Decor[]) {
  out.length = 0;
  for (let cy = Math.floor(y0 / w.cell); cy <= Math.floor(y1 / w.cell); cy++) {
    for (let cx = Math.floor(x0 / w.cell); cx <= Math.floor(x1 / w.cell); cx++) {
      const list = w.decorCells.get(`${cx},${cy}`);
      if (!list) continue;
      for (const t of list) if (t.x > x0 && t.x < x1 && t.y > y0 && t.y < y1) out.push(t);
    }
  }
  return out;
}
