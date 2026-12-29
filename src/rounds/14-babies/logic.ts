// Pure logic for the Babies stop (no React, easy to test).
import type { NetPlayer, RoundResult } from '../types';
import type { Baby, BabiesContent } from './content';

/** Lowercase, letters only: " Elliott! " -> "elliott". */
export function normalize(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '');
}

/** Number of single-letter edits (add, remove, change) between two words. */
export function editDistance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

/** Does this guess name this baby? Exact (any accepted spelling) or 1 typo off for longer names. */
export function isMatch(guess: string, baby: Baby, typoMinLength: number): boolean {
  const g = normalize(guess);
  if (!g) return false;
  return baby.accept.some((spelling) => {
    const s = normalize(spelling);
    return g === s || (s.length >= typoMinLength && editDistance(g, s) <= 1);
  });
}

export type Verdict = 'right' | 'wrong' | 'empty' | 'otherBox';

/** Judge a guess typed in one baby's box. */
export function judge(guess: string, babyId: string, c: Pick<BabiesContent, 'babies' | 'typoMinLength'>): Verdict {
  if (!normalize(guess)) return 'empty';
  const baby = c.babies.find((b) => b.id === babyId);
  if (baby && isMatch(guess, baby, c.typoMinLength)) return 'right';
  if (c.babies.some((b) => b.id !== babyId && isMatch(guess, b, c.typoMinLength))) return 'otherBox';
  return 'wrong';
}

// ---- shared values of the team (setOnce keys) ----
/** Set once a baby's box is answered: value = who answered it. */
export const solvedKey = (babyId: string) => `b-${babyId}`;
/** Set once a player tapped "Clear stage". */
export const clearKey = (playerId: string) => `c-${playerId}`;

/** `shown` = the leader skipped it: the name is shown, no points. */
export interface Solved { by: string; shown?: boolean }

export interface TeamStatus {
  solved: Record<string, Solved>; // babyId -> who named it
  solvedCount: number; // named by the team (not the shown ones)
  allSolved: boolean;
  online: NetPlayer[];
  clearedIds: string[]; // online players who tapped Clear stage
  allCleared: boolean; // every online teammate tapped Clear stage
}

export function teamStatus(shared: Record<string, unknown>, teammates: readonly NetPlayer[], babies: readonly Baby[]): TeamStatus {
  const solved: Record<string, Solved> = {};
  for (const b of babies) {
    const v = shared[solvedKey(b.id)];
    if (v) solved[b.id] = { by: typeof v === 'object' && typeof (v as Solved).by === 'string' ? (v as Solved).by : '', ...((v as Solved).shown === true ? { shown: true } : {}) };
  }
  const solvedCount = Object.values(solved).filter((x) => !x.shown).length;
  const online = teammates.filter((m) => m.connected);
  const clearedIds = online.filter((m) => shared[clearKey(m.id)]).map((m) => m.id);
  return {
    solved, solvedCount,
    allSolved: Object.keys(solved).length === babies.length,
    online, clearedIds,
    allCleared: online.length > 0 && clearedIds.length === online.length,
  };
}

/** Score 0-100: points per baby named. */
export function scoreFor(solvedCount: number, pointsPerBaby: number): number {
  return Math.max(0, Math.min(100, Math.round(solvedCount * pointsPerBaby)));
}

/** Host-card line: "1/2 babies" while answering, then "Clearing 2/4". */
export function progressNote(s: TeamStatus, babyCount: number, c: Pick<BabiesContent, 'text'>): string {
  return s.allSolved ? `${c.text.clearing} ${s.clearedIds.length}/${s.online.length}` : `${s.solvedCount}/${babyCount} ${c.text.babies}`;
}

export function resultFor(s: TeamStatus, c: Pick<BabiesContent, 'babies' | 'pointsPerBaby' | 'text'>): RoundResult {
  return {
    score: scoreFor(s.solvedCount, c.pointsPerBaby),
    detail: `${s.solvedCount}/${c.babies.length} ${c.text.babies} ${c.text.named}`,
    stats: { named: s.solvedCount },
  };
}
