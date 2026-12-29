// Pure logic for the "5 more newcomers!" stop (no React, easy to test).
import type { NetPlayer, RoundResult } from '../types';
import type { Newcomer, NewcomersContent } from './content';

/** Lowercase, letters only: " Sarah L. " -> "sarahl". */
export function normalize(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '');
}

/** The first word, letters only: "Sarah Lin" -> "sarah". */
export function firstWord(s: string): string {
  return normalize(s.trim().split(/\s+/)[0] ?? '');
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

/**
 * Does this guess name this newcomer? The whole answer or its first word
 * ("Sarah Lin" -> "sarah") must be an accepted spelling, or 1 typo off for longer names.
 */
export function isMatch(guess: string, person: Newcomer, typoMinLength: number): boolean {
  const words = [normalize(guess), firstWord(guess)].filter(Boolean);
  if (!words.length) return false;
  return person.accept.some((spelling) => {
    const s = normalize(spelling);
    return words.some((g) => g === s || (s.length >= typoMinLength && editDistance(g, s) <= 1));
  });
}

export type Verdict = 'right' | 'wrong' | 'empty' | 'otherCard';

/**
 * Judge a guess typed in one card. Cards of the same group (the two Sarahs)
 * are interchangeable, so a Sarah answer is right in either Sarah card.
 */
export function judge(guess: string, cardId: string, c: Pick<NewcomersContent, 'newcomers' | 'typoMinLength'>): Verdict {
  if (!normalize(guess)) return 'empty';
  const card = c.newcomers.find((n) => n.id === cardId);
  if (!card) return 'wrong';
  const sameGroup = c.newcomers.filter((n) => n.group === card.group);
  if (sameGroup.some((n) => isMatch(guess, n, c.typoMinLength))) return 'right';
  if (c.newcomers.some((n) => n.group !== card.group && isMatch(guess, n, c.typoMinLength))) return 'otherCard';
  return 'wrong';
}

/** The verse with every spelling of the name replaced by the blank ("Sara's" -> "____'s"). */
export function blankVerse(text: string, person: Newcomer, blank: string): string {
  // Longest spelling first, so "Sarah" is blanked whole and not as "Sara" + "h".
  const names = [...person.accept].sort((a, b) => b.length - a.length).map((n) => n.replace(/[^A-Za-z]/g, '')).filter(Boolean);
  if (!names.length) return text;
  return text.replace(new RegExp(`\\b(${names.join('|')})\\b`, 'gi'), blank);
}

// ---- shared values of the team (setOnce keys) ----
/** Set once a card is answered: value = who answered it. */
export const solvedKey = (cardId: string) => `n-${cardId}`;
/** Set once a player tapped "Clear stage". */
export const clearKey = (playerId: string) => `c-${playerId}`;

/** `shown` = the leader skipped it: the name is shown, no points. */
export interface Solved { by: string; shown?: boolean }

export interface TeamStatus {
  solved: Record<string, Solved>; // cardId -> who named it
  solvedCount: number; // named by the team (not the shown ones)
  allSolved: boolean;
  online: NetPlayer[];
  clearedIds: string[]; // online players who tapped Clear stage
  allCleared: boolean; // every online teammate tapped Clear stage
}

export function teamStatus(shared: Record<string, unknown>, teammates: readonly NetPlayer[], cards: readonly Newcomer[]): TeamStatus {
  const solved: Record<string, Solved> = {};
  for (const n of cards) {
    const v = shared[solvedKey(n.id)];
    if (v) solved[n.id] = { by: typeof v === 'object' && typeof (v as Solved).by === 'string' ? (v as Solved).by : '', ...((v as Solved).shown === true ? { shown: true } : {}) };
  }
  const solvedCount = Object.values(solved).filter((x) => !x.shown).length;
  const online = teammates.filter((m) => m.connected);
  const clearedIds = online.filter((m) => shared[clearKey(m.id)]).map((m) => m.id);
  return {
    solved, solvedCount,
    allSolved: Object.keys(solved).length === cards.length,
    online, clearedIds,
    allCleared: online.length > 0 && clearedIds.length === online.length,
  };
}

/** Score 0-100: points per newcomer named. */
export function scoreFor(solvedCount: number, pointsPerNewcomer: number): number {
  return Math.max(0, Math.min(100, Math.round(solvedCount * pointsPerNewcomer)));
}

/** Host-card line: "2/5 named" while answering, then "Clearing 1/3". */
export function progressNote(s: TeamStatus, cardCount: number, c: Pick<NewcomersContent, 'text'>): string {
  return s.allSolved ? `${c.text.clearing} ${s.clearedIds.length}/${s.online.length}` : `${s.solvedCount}/${cardCount} ${c.text.named}`;
}

export function resultFor(s: TeamStatus, c: Pick<NewcomersContent, 'newcomers' | 'pointsPerNewcomer' | 'text'>): RoundResult {
  return {
    score: scoreFor(s.solvedCount, c.pointsPerNewcomer),
    detail: `${s.solvedCount}/${c.newcomers.length} ${c.text.named}`,
    stats: { named: s.solvedCount },
  };
}
