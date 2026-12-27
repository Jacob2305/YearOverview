// Turns the answer lines in content.ts into answers the matcher can use.
import type { KrillionPrompt, Tier } from '../content';
import { buildMatcher, type Matcher } from './matching';

export interface BankAnswer {
  name: string;     // the answer's name (never listed to players)
  terms: string[];  // everything accepted
  tier: Tier;
  note: string;     // reference / note, may be ''
}

export interface BankPrompt { prompt: KrillionPrompt; answers: BankAnswer[]; match: Matcher }

/** From most obvious to rarest. */
export const TIERS: Tier[] = ['plankton', 'schooler', 'rare', 'deepCut', 'krillion'];

/** 'Shown / Alias | note | hidden1, hidden2' -> an answer. */
export function parseAnswer(line: string, tier: Tier): BankAnswer {
  const [shown = '', note = '', hidden = ''] = line.split('|').map((s) => s.trim());
  const terms = [
    ...shown.split(' / '),
    ...hidden.split(','),
  ].map((s) => s.trim()).filter(Boolean);
  return { name: shown, terms, tier, note };
}

export function bankFor(prompt: KrillionPrompt): BankPrompt {
  const answers = TIERS.flatMap((tier) => prompt[tier].map((line) => parseAnswer(line, tier)));
  return { prompt, answers, match: buildMatcher(answers, prompt.ignoreWords) };
}

/** Only the prompts that are switched on, in order. */
export function playedPrompts(prompts: readonly KrillionPrompt[]): BankPrompt[] {
  return prompts.filter((p) => p.enabled).map(bankFor);
}
