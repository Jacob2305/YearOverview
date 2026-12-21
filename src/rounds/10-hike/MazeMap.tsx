// Draws a maze as SVG (walls, start, goal, landmarks). Used by both the
// holder's dark view and the teammates' full map.
import type { CSSProperties } from 'react';
import { cellX, cellY, E, N, S, W, type Maze } from './maze';

export const UNIT = 100; // SVG units per cell (big numbers keep emoji text crisp)

interface Props {
  maze: Maze;
  startEmoji: string;
  goalEmoji: string;
  width?: number | string;
  height?: number | string;
  style?: CSSProperties;
  showLabels?: boolean; // "START" / "GOAL" text under the emoji (teammate map)
}

export function MazeMap({ maze, startEmoji, goalEmoji, width, height, style, showLabels }: Props) {
  const pad = 6; // room for the outer wall's stroke
  const w = maze.cols * UNIT;
  const h = maze.rows * UNIT;

  // One path with every wall segment: each cell draws its top + left walls,
  // the last row/column also draw bottom/right.
  let d = '';
  for (let i = 0; i < maze.walls.length; i++) {
    const x = cellX(maze, i) * UNIT;
    const y = cellY(maze, i) * UNIT;
    const wl = maze.walls[i];
    if (wl & N) d += `M${x} ${y}h${UNIT}`;
    if (wl & W) d += `M${x} ${y}v${UNIT}`;
    if (wl & S && cellY(maze, i) === maze.rows - 1) d += `M${x} ${y + UNIT}h${UNIT}`;
    if (wl & E && cellX(maze, i) === maze.cols - 1) d += `M${x + UNIT} ${y}v${UNIT}`;
  }

  const emojiAt = (cell: number, emoji: string, key: string, label?: string) => {
    const cx = (cellX(maze, cell) + 0.5) * UNIT;
    const cy = (cellY(maze, cell) + 0.5) * UNIT;
    return (
      <g key={key}>
        <text x={cx} y={cy} dy="0.35em" textAnchor="middle" fontSize={UNIT * 0.62}>
          {emoji}
        </text>
        {label && (
          <text x={cx} y={cy + UNIT * 0.46} textAnchor="middle" fontSize={UNIT * 0.2} fontWeight={900} fill="var(--ink)">
            {label}
          </text>
        )}
      </g>
    );
  };

  return (
    <svg
      viewBox={`${-pad} ${-pad} ${w + pad * 2} ${h + pad * 2}`}
      width={width}
      height={height}
      style={{ display: 'block', ...style }}
      aria-label="maze map"
    >
      <rect x={0} y={0} width={w} height={h} fill="#d9efc2" />
      {/* goal cell gets a soft highlight so it pops on the map */}
      <rect
        x={cellX(maze, maze.goal) * UNIT}
        y={cellY(maze, maze.goal) * UNIT}
        width={UNIT}
        height={UNIT}
        fill="var(--sun)"
        opacity={0.6}
      />
      <path d={d} stroke="var(--ink)" strokeWidth={UNIT * 0.12} strokeLinecap="round" fill="none" />
      {maze.landmarks.map((l, k) => emojiAt(l.cell, l.emoji, 'lm' + k))}
      {emojiAt(maze.start, startEmoji, 'start', showLabels ? 'START' : undefined)}
      {emojiAt(maze.goal, goalEmoji, 'goal', showLabels ? 'GOAL' : undefined)}
    </svg>
  );
}
