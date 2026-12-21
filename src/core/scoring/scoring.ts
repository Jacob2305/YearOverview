// Totals, rankings and fun titles. Pure functions, no Firebase.

/** Team scores for one round: roundId -> teamId -> score. */
export type RoundScores = Record<string, Record<string, { score?: number } | undefined> | undefined>;

/** Total per team: sum of submitted round scores (only counted rounds) + manual adjustments. */
export function teamTotals(
  teamIds: readonly string[],
  scores: RoundScores,
  adjust: Record<string, number> = {},
  countedRoundIds?: readonly string[],
): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const teamId of teamIds) {
    let sum = adjust[teamId] ?? 0;
    for (const [roundId, byTeam] of Object.entries(scores)) {
      if (countedRoundIds && !countedRoundIds.includes(roundId)) continue;
      sum += clampScore(byTeam?.[teamId]?.score ?? 0);
    }
    totals[teamId] = sum;
  }
  return totals;
}

export function clampScore(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, Math.round(n)));
}

export interface Ranked { teamId: string; total: number; rank: number } // rank 1 = best

/** Highest total first. Ties share a rank (1, 2, 2, 4). */
export function rankTeams(totals: Record<string, number>): Ranked[] {
  const sorted = Object.entries(totals).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  return sorted.map(([teamId, total]) => ({
    teamId,
    total,
    rank: 1 + sorted.filter(([, t]) => t > total).length,
  }));
}

/** A fun title for EVERY team, by rank. Tied teams get the same title. */
export function funTitles(ranked: readonly Ranked[], titles: readonly string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const r of ranked) out[r.teamId] = titles.length ? titles[Math.min(r.rank - 1, titles.length - 1)] : '';
  return out;
}
