// Making teams, shuffling and moving players. Pure functions.
import type { Assignments, TeamInfo, TeamPlayer } from './types';

export interface TeamStyle { name: string; color: string; symbol: string }

/**
 * How many teams to make for a number of players.
 * Aims for the target size, makes at least 2 teams when there are enough
 * players, and never makes teams smaller than minSize if it can avoid it.
 */
export function teamCountFor(playerCount: number, targetSize: number, minSize: number): number {
  if (playerCount <= 0) return 0;
  let count = Math.max(1, Math.round(playerCount / targetSize));
  if (playerCount >= minSize * 2) count = Math.max(2, count);
  while (count > 1 && Math.floor(playerCount / count) < minSize) count--;
  return count;
}

/** Team info for `count` teams, using the configured names, then "Team N". */
export function makeTeams(count: number, styles: TeamStyle[]): TeamInfo[] {
  return Array.from({ length: count }, (_, i) => {
    const s = styles[i] ?? { name: `Team ${i + 1}`, color: '#999999', symbol: String(i + 1) };
    return { id: `t${i + 1}`, ...s };
  });
}

/** Random shuffle (Fisher-Yates). `random` returns [0, 1). */
export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Shuffle players into teams. Team sizes differ by at most 1. */
export function shuffleIntoTeams(
  playerIds: readonly string[],
  teams: readonly TeamInfo[],
  random: () => number = Math.random,
): Assignments {
  const out: Assignments = {};
  if (teams.length === 0) return out;
  shuffle(playerIds, random).forEach((id, i) => {
    out[id] = teams[i % teams.length].id;
  });
  return out;
}

/** Move one player to another team. */
export function movePlayer(a: Assignments, playerId: string, teamId: string): Assignments {
  return { ...a, [playerId]: teamId };
}

/** Remove a player from their team (e.g. they left). */
export function removePlayer(a: Assignments, playerId: string): Assignments {
  const out = { ...a };
  delete out[playerId];
  return out;
}

/** Put a late joiner on the smallest team (first one wins a tie). */
export function addToSmallestTeam(a: Assignments, playerId: string, teams: readonly TeamInfo[]): Assignments {
  if (teams.length === 0) return a;
  const sizes = teamSizes(a, teams);
  const smallest = teams.reduce((best, t) => (sizes[t.id] < sizes[best.id] ? t : best), teams[0]);
  return { ...a, [playerId]: smallest.id };
}

export function teamSizes(a: Assignments, teams: readonly TeamInfo[]): Record<string, number> {
  const sizes: Record<string, number> = Object.fromEntries(teams.map((t) => [t.id, 0]));
  for (const teamId of Object.values(a)) if (teamId in sizes) sizes[teamId]++;
  return sizes;
}

/** Members of a team in a stable order (by join time, then id). */
export function membersOf(a: Assignments, teamId: string, players: readonly TeamPlayer[]): TeamPlayer[] {
  return players
    .filter((p) => a[p.id] === teamId)
    .sort((x, y) => x.joinedAt - y.joinedAt || x.id.localeCompare(y.id));
}

/** Players who are in the game but not on any team. */
export function unassigned(a: Assignments, players: readonly TeamPlayer[]): TeamPlayer[] {
  return players.filter((p) => !a[p.id]);
}

/** Teams with nobody on them (they should not play a round). */
export function emptyTeams(a: Assignments, teams: readonly TeamInfo[]): TeamInfo[] {
  const sizes = teamSizes(a, teams);
  return teams.filter((t) => sizes[t.id] === 0);
}
