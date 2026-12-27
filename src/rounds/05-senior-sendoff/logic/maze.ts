// The maze: made from the round seed, so every phone (and every team) gets
// the same one. It is carved by a random walk from the start, so every cell
// can be reached: the maze is always solvable. Pure.
import { makeRng } from '../../../ui/rng';

export type Cell = { x: number; y: number };
export type Dir = 0 | 1 | 2 | 3; // up, right, down, left
export const DX = [0, 1, 0, -1];
export const DY = [-1, 0, 1, 0];
const OPPOSITE = [2, 3, 0, 1];

export interface Maze {
  cols: number;
  rows: number;
  /** Per cell (index y * cols + x): bit (1 << dir) set = open that way. */
  open: number[];
  start: Cell;
  /** One goal cell per senior, in the seniors' order. */
  goals: Cell[];
}

export interface MazeSettings { cols: number; rows: number; loopChance: number }

export const cellIndex = (m: Maze, c: Cell) => c.y * m.cols + c.x;
export const sameCell = (a: Cell, b: Cell) => a.x === b.x && a.y === b.y;

/** Can you walk from cell c one step in direction d? */
export function canMove(m: Maze, c: Cell, d: Dir): boolean {
  return (m.open[cellIndex(m, c)] & (1 << d)) !== 0;
}

export function step(c: Cell, d: Dir): Cell {
  return { x: c.x + DX[d], y: c.y + DY[d] };
}

export function makeMaze(seed: string, s: MazeSettings, goalCount: number): Maze {
  const rng = makeRng(`${seed}:secret-angel-maze`);
  const { cols, rows } = s;
  const open = new Array<number>(cols * rows).fill(0);
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < cols && y < rows;
  const carve = (x: number, y: number, d: Dir) => {
    open[y * cols + x] |= 1 << d;
    open[(y + DY[d]) * cols + x + DX[d]] |= 1 << OPPOSITE[d];
  };
  const start = { x: Math.floor(cols / 2), y: Math.floor(rows / 2) };

  // Random walk with backtracking: visits every cell once.
  const seen = new Array<boolean>(cols * rows).fill(false);
  const stack: Cell[] = [start];
  seen[start.y * cols + start.x] = true;
  while (stack.length) {
    const c = stack[stack.length - 1];
    const dirs = rng.shuffle([0, 1, 2, 3] as Dir[]).filter((d) => {
      const nx = c.x + DX[d], ny = c.y + DY[d];
      return inside(nx, ny) && !seen[ny * cols + nx];
    });
    if (!dirs.length) { stack.pop(); continue; }
    const d = dirs[0];
    carve(c.x, c.y, d);
    const n = step(c, d);
    seen[n.y * cols + n.x] = true;
    stack.push(n);
  }

  // A few extra openings make loops, so a dead end is less of a trap.
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (x + 1 < cols && rng.next() < s.loopChance) carve(x, y, 1);
      if (y + 1 < rows && rng.next() < s.loopChance) carve(x, y, 2);
    }
  }

  // Goals near the corners and edge middles (shuffled), nudged up to 2 cells inward.
  const mx = Math.floor(cols / 2), my = Math.floor(rows / 2);
  const anchors = rng.shuffle([
    [0, 0], [cols - 1, 0], [0, rows - 1], [cols - 1, rows - 1],
    [mx, 0], [mx, rows - 1], [0, my], [cols - 1, my],
  ]);
  const goals: Cell[] = [];
  const taken = (c: Cell) => sameCell(c, start) || goals.some((g) => sameCell(g, c));
  for (let i = 0; i < goalCount; i++) {
    let c: Cell;
    if (i < anchors.length) {
      const [ax, ay] = anchors[i];
      const nudge = (a: number, max: number) => (a === 0 ? rng.int(0, 2) : a === max ? max - rng.int(0, 2) : a + rng.int(-1, 1));
      c = { x: nudge(ax, cols - 1), y: nudge(ay, rows - 1) };
    } else {
      c = { x: rng.int(0, cols - 1), y: rng.int(0, rows - 1) };
    }
    while (taken(c)) c = { x: rng.int(0, cols - 1), y: rng.int(0, rows - 1) };
    goals.push(c);
  }
  return { cols, rows, open, start, goals };
}

/** Steps from `from` to every cell (-1 = can't reach). For tests and the Lab bots. */
export function distancesFrom(m: Maze, from: Cell): number[] {
  const dist = new Array<number>(m.cols * m.rows).fill(-1);
  dist[cellIndex(m, from)] = 0;
  const queue: Cell[] = [from];
  for (let i = 0; i < queue.length; i++) {
    const c = queue[i];
    for (const d of [0, 1, 2, 3] as Dir[]) {
      if (!canMove(m, c, d)) continue;
      const n = step(c, d);
      if (dist[cellIndex(m, n)] >= 0) continue;
      dist[cellIndex(m, n)] = dist[cellIndex(m, c)] + 1;
      queue.push(n);
    }
  }
  return dist;
}

/** The direction of the first step on a shortest path from c to goal (for bots). */
export function nextStepToward(m: Maze, c: Cell, goal: Cell): Dir | null {
  const dist = distancesFrom(m, goal);
  let best: Dir | null = null;
  for (const d of [0, 1, 2, 3] as Dir[]) {
    if (!canMove(m, c, d)) continue;
    const n = step(c, d);
    if (best === null || dist[cellIndex(m, n)] < dist[cellIndex(m, step(c, best))]) best = d;
  }
  return best;
}

/**
 * The arrow helper's angle in degrees (0 = up, 90 = right, clockwise), or null
 * at the college. followPath false = straight at the goal (a compass);
 * true = the first step of the shortest path.
 */
export function hintAngle(m: Maze, from: Cell, goal: Cell, followPath: boolean): number | null {
  if (sameCell(from, goal)) return null;
  if (followPath) {
    const d = nextStepToward(m, from, goal);
    return d === null ? null : d * 90;
  }
  const deg = (Math.atan2(goal.x - from.x, from.y - goal.y) * 180) / Math.PI;
  return Math.round((deg + 360) % 360);
}

/** How many ways are open from a cell (1 = dead end, 3+ = junction). */
export function openCount(m: Maze, c: Cell): number {
  return ([0, 1, 2, 3] as Dir[]).filter((d) => canMove(m, c, d)).length;
}

/**
 * Arrow buttons: one cell that way, or null if a wall is in the way.
 */
export function arrowMove(m: Maze, c: Cell, d: Dir): Cell | null {
  return canMove(m, c, d) ? step(c, d) : null;
}

/**
 * Swipe: the senior just walked into `at` going `dir`. Which way next?
 * - On a college (`stops`): stop.
 * - A new swipe (`queued`) that is open here: turn that way.
 * - A straight corridor (exactly 2 ways open, one of them ahead): keep going.
 * - A corner (exactly 2 ways open, not ahead): stop, or follow it round
 *   when `roundCorners` is on (content.maze.slideRoundCorners).
 * - Anything else (junction, dead end): stop.
 * The queued swipe waits until a cell where it is possible (or the stop).
 */
export function slideNext(m: Maze, at: Cell, dir: Dir, queued: Dir | null, stops: Cell[], roundCorners = false): { dir: Dir | null; queued: Dir | null } {
  if (stops.some((g) => sameCell(g, at))) return { dir: null, queued: null };
  if (queued !== null && canMove(m, at, queued)) return { dir: queued, queued: null };
  if (openCount(m, at) === 2) {
    if (canMove(m, at, dir)) return { dir, queued };
    if (roundCorners) {
      const back = (dir + 2) % 4;
      const turn = ([0, 1, 2, 3] as Dir[]).find((d) => d !== back && canMove(m, at, d));
      if (turn !== undefined) return { dir: turn, queued };
    }
  }
  return { dir: null, queued: null };
}

/** Every cell a swipe from `from` walks through (no new swipe). For tests and bots. */
export function slidePath(m: Maze, from: Cell, d: Dir, stops: Cell[], roundCorners = false): Cell[] {
  const path: Cell[] = [];
  let at = from;
  let dir: Dir | null = canMove(m, from, d) ? d : null;
  while (dir !== null && path.length < m.cols * m.rows) {
    at = step(at, dir);
    path.push(at);
    dir = slideNext(m, at, dir, null, stops, roundCorners).dir;
  }
  return path;
}

/** All wall lines as one SVG path, in pixels. */
export function wallPath(m: Maze, px: number): string {
  const parts: string[] = [`M0 0H${m.cols * px}V${m.rows * px}H0Z`];
  for (let y = 0; y < m.rows; y++) {
    for (let x = 0; x < m.cols; x++) {
      const o = m.open[y * m.cols + x];
      if (x + 1 < m.cols && !(o & 2)) parts.push(`M${(x + 1) * px} ${y * px}V${(y + 1) * px}`);
      if (y + 1 < m.rows && !(o & 4)) parts.push(`M${x * px} ${(y + 1) * px}H${(x + 1) * px}`);
    }
  }
  return parts.join('');
}
