// Stars and the 0-100 round score.

export type Targets = [number, number, number];

/** Star targets for a team size. Sizes above the table use the biggest entry. */
export function targetsFor(players: number, table: Record<number, Targets>): Targets {
  const sizes = Object.keys(table).map(Number).sort((a, b) => a - b);
  const n = Math.max(sizes[0], Math.min(sizes[sizes.length - 1], Math.round(players) || 1));
  return table[n] ?? table[sizes.find((s) => s >= n) ?? sizes[sizes.length - 1]];
}

/** 0, 1, 2 or 3 stars. */
export function starsFor(points: number, t: Targets): number {
  return points >= t[2] ? 3 : points >= t[1] ? 2 : points >= t[0] ? 1 : 0;
}

/** The normal 0-100 round score: points compared with the 3-star target. */
export function roundScore(points: number, t: Targets): number {
  return Math.max(0, Math.min(100, Math.round((points / Math.max(1, t[2])) * 100)));
}

export function starText(stars: number): string {
  return '★'.repeat(stars) + '☆'.repeat(3 - stars);
}
