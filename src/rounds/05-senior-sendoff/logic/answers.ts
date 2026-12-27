// Checking typed names (parts 1 and 3) and built words (part 2). Pure.
import type { Answer } from '../content';

/** Lower-case letters only: "  Tim! " -> "tim". */
export const normalize = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

/** How many single-letter edits turn a into b. */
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

/** Which answer (id) a typed name means, or null. Long names may have one typo. */
export function matchName(typed: string, answers: Answer[], typoMinLength: number): string | null {
  const t = normalize(typed);
  if (!t) return null;
  for (const a of answers) if (a.accept.some((x) => normalize(x) === t)) return a.id;
  for (const a of answers) {
    if (a.accept.some((x) => normalize(x).length >= typoMinLength && editDistance(normalize(x), t) <= 1)) return a.id;
  }
  return null;
}

export type Guess =
  | { kind: 'empty' }
  | { kind: 'new'; id: string }
  | { kind: 'already'; id: string }
  | { kind: 'wrong' };

/** Judge a typed name against a part's answers and what the team already found. */
export function judgeName(typed: string, answers: Answer[], found: string[], typoMinLength: number): Guess {
  if (!normalize(typed)) return { kind: 'empty' };
  const id = matchName(typed, answers, typoMinLength);
  if (!id) return { kind: 'wrong' };
  return found.includes(id) ? { kind: 'already', id } : { kind: 'new', id };
}

export type WordCheck = 'new' | 'already' | 'wrong';

/** Is this built word one of ours, and is it new? */
export function checkWord(word: string, words: string[], found: string[]): WordCheck {
  const w = word.toUpperCase();
  if (!words.map((x) => x.toUpperCase()).includes(w)) return 'wrong';
  return found.includes(w) ? 'already' : 'new';
}
