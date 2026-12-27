// What happens to a typed guess (pure, no React). Like the real Krillion:
// only an answer that is ON the list locks in (uses a try and scores its tier).
// A guess that is not on the list, or an answer already given on an earlier
// try of this question, uses nothing: the player just keeps guessing until
// they hit a listed answer or the question's time runs out.
import type { Tier } from '../content';
import type { BankPrompt } from './bank';
import { alreadyTried, type Attempt, type PlayerRecord } from './round';

export type Verdict =
  | { kind: 'empty' }                                   // nothing typed
  | { kind: 'invalid'; guess: string }                  // not on the list: guess again
  | { kind: 'used'; guess: string }                     // already said on this question: guess again
  | { kind: 'didYouMean'; answerIndex: number }         // close spelling: ask "Did you mean …?"
  | { kind: 'ambiguous'; answerIndexes: number[] }      // ask "Be more specific: A or B?"
  | { kind: 'lock'; attempt: Attempt; shown: string };  // a listed answer: uses a try, scores its tier

/** The first name of an answer line ('Cow / Ox / Bull' -> 'Cow'). */
export const answerName = (p: BankPrompt, answerIndex: number) => p.answers[answerIndex].name.split(' / ')[0];

/** The try for a listed answer. */
export function attemptFor(p: BankPrompt, points: Record<Tier, number>, answerIndex: number): Attempt {
  const a = p.answers[answerIndex];
  return { key: a.name, t: answerName(p, answerIndex), k: a.tier, p: points[a.tier] };
}

/**
 * Judge what the player typed for question `p` (its id is `promptId` in the record).
 * `confirmed` = the answer index of a "Did you mean …?" the player said yes to.
 */
export function judgeGuess(
  p: BankPrompt, points: Record<Tier, number>, rec: PlayerRecord | null | undefined,
  typed: string, confirmed?: number,
): Verdict {
  const guess = typed.trim().slice(0, 40);
  const lockIfNew = (answerIndex: number, shown: string): Verdict => {
    const attempt = attemptFor(p, points, answerIndex);
    return alreadyTried(rec, p.prompt.id, attempt.key) ? { kind: 'used', guess: shown } : { kind: 'lock', attempt, shown };
  };
  if (confirmed != null) return lockIfNew(confirmed, answerName(p, confirmed));
  const r = p.match(typed);
  if (r.kind === 'empty') return { kind: 'empty' };
  if (r.kind === 'exact') return lockIfNew(r.index, guess);
  if (r.kind === 'fuzzy') return { kind: 'didYouMean', answerIndex: r.index };
  if (r.kind === 'ambiguous') return { kind: 'ambiguous', answerIndexes: r.indexes };
  return { kind: 'invalid', guess };
}

/** A content.ts message with {guess} filled in. */
export const fillGuess = (template: string, guess: string) => template.replace('{guess}', guess);
