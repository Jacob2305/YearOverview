// Maze generation + landmarks, shared by Game (holder) and TeammateView (map).
// Same seed + same maze number -> exactly the same maze on every phone.
import { makeRng } from '../../ui/rng';

// Wall bits for each cell.
export const N = 1;
export const E = 2;
export const S = 4;
export const W = 8;

export type Dir = 'up' | 'down' | 'left' | 'right';
export const DIRS: Record<Dir, { bit: number; dx: number; dy: number }> = {
  up: { bit: N, dx: 0, dy: -1 },
  down: { bit: S, dx: 0, dy: 1 },
  left: { bit: W, dx: -1, dy: 0 },
  right: { bit: E, dx: 1, dy: 0 },
};
const OPPOSITE: Record<number, number> = { [N]: S, [S]: N, [E]: W, [W]: E };

export interface Landmark {
  cell: number;
  emoji: string;
  name: string;
}

export interface Maze {
  cols: number;
  rows: number;
  walls: number[]; // per cell (index = y * cols + x), bitmask of N/E/S/W walls still standing
  start: number;
  goal: number;
  landmarks: Landmark[];
  distToGoal: number[]; // shortest-path steps from each cell to the goal
}

export const cellX = (m: Maze, i: number) => i % m.cols;
export const cellY = (m: Maze, i: number) => Math.floor(i / m.cols);

/** Cell index after moving, or -1 if a wall is in the way. */
export function step(m: Maze, from: number, dir: Dir): number {
  const d = DIRS[dir];
  if (m.walls[from] & d.bit) return -1;
  return from + d.dx + d.dy * m.cols;
}

/** Breadth-first search: steps from `from` to every cell. */
export function distances(cols: number, rows: number, walls: number[], from: number): number[] {
  const dist = new Array<number>(cols * rows).fill(-1);
  dist[from] = 0;
  const queue = [from];
  for (let q = 0; q < queue.length; q++) {
    const c = queue[q];
    for (const d of Object.values(DIRS)) {
      if (walls[c] & d.bit) continue;
      const n = c + d.dx + d.dy * cols;
      if (dist[n] === -1) {
        dist[n] = dist[c] + 1;
        queue.push(n);
      }
    }
  }
  return dist;
}

/**
 * Recursive-backtracker (depth-first) maze. Start is the bottom-left cell,
 * the goal is the cell farthest from it (so every maze is a real trek).
 */
export function makeMaze(
  seed: string,
  n: number,
  size: { cols: number; rows: number },
  landmarkEmojis: readonly string[],
  landmarkNames: readonly string[],
  landmarkCount: number,
): Maze {
  const { cols, rows } = size;
  const rng = makeRng(seed + ':maze' + n);
  const walls = new Array<number>(cols * rows).fill(N | E | S | W);
  const visited = new Array<boolean>(cols * rows).fill(false);
  const start = (rows - 1) * cols; // bottom-left

  // Carve with an explicit stack (no recursion limits).
  const stack = [start];
  visited[start] = true;
  while (stack.length) {
    const c = stack[stack.length - 1];
    const x = c % cols;
    const y = Math.floor(c / cols);
    const options = Object.values(DIRS).filter((d) => {
      const nx = x + d.dx;
      const ny = y + d.dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !visited[ny * cols + nx];
    });
    if (!options.length) {
      stack.pop();
      continue;
    }
    const d = rng.pick(options);
    const next = c + d.dx + d.dy * cols;
    walls[c] &= ~d.bit;
    walls[next] &= ~OPPOSITE[d.bit];
    visited[next] = true;
    stack.push(next);
  }

  // Goal = farthest cell from start (first one wins ties, so it is deterministic).
  const fromStart = distances(cols, rows, walls, start);
  let goal = start;
  fromStart.forEach((d, i) => {
    if (d > fromStart[goal]) goal = i;
  });

  // Landmarks: prefer junctions (3+ openings), where directions matter most.
  const lmRng = makeRng(seed + ':landmarks' + n);
  const openings = (i: number) => 4 - [N, E, S, W].filter((b) => walls[i] & b).length;
  const cells = lmRng
    .shuffle([...Array(cols * rows).keys()].filter((i) => i !== start && i !== goal))
    .sort((a, b) => Number(openings(b) >= 3) - Number(openings(a) >= 3)); // stable sort keeps the shuffle
  const emojiOrder = lmRng.shuffle([...landmarkEmojis.keys()]);
  const landmarks: Landmark[] = [];
  for (let k = 0; k < Math.min(landmarkCount, cells.length); k++) {
    const e = emojiOrder[k % emojiOrder.length];
    landmarks.push({ cell: cells[k], emoji: landmarkEmojis[e], name: landmarkNames[e] ?? '' });
  }

  return { cols, rows, walls, start, goal, landmarks, distToGoal: distances(cols, rows, walls, goal) };
}

/** All mazes of the round, built the same way on every phone. */
export function makeAllMazes(
  seed: string,
  c: {
    mazes: readonly { cols: number; rows: number }[];
    landmarkEmojis: readonly string[];
    landmarkNames: readonly string[];
    landmarksPerMaze: number;
  },
): Maze[] {
  return c.mazes.map((size, n) => makeMaze(seed, n, size, c.landmarkEmojis, c.landmarkNames, c.landmarksPerMaze));
}
