// The word list and each team's deck. Pure: no React, no network.
import { makeRng } from '../../../ui/rng';
import type { TorontoContent } from '../content';

export interface Word { text: string; category: string; emoji: string; ref: string }

type WordSource = Pick<TorontoContent, 'categories' | 'refs'>;

/** Every word of the enabled categories, in list order. */
export function enabledWords(c: WordSource): Word[] {
  return c.categories
    .filter((cat) => cat.enabled)
    .flatMap((cat) => cat.words.map((text) => ({ text, category: cat.id, emoji: cat.emoji, ref: c.refs[text] ?? '' })));
}

/**
 * One team's order of words (indexes into `words`): shuffled from the seed,
 * with the categories spread evenly. Each word gets a spot (i + random) / n
 * inside its own shuffled category, then all words are sorted by spot, so a
 * category with half the words fills about every second card.
 */
export function makeDeck(words: readonly Word[], seed: string): number[] {
  const rng = makeRng(`${seed}:deck`);
  const byCat = new Map<string, number[]>();
  words.forEach((w, i) => { if (!byCat.has(w.category)) byCat.set(w.category, []); byCat.get(w.category)!.push(i); });
  const spots: { i: number; at: number }[] = [];
  for (const list of byCat.values()) {
    rng.shuffle(list).forEach((i, k) => spots.push({ i, at: (k + rng.next()) / list.length }));
  }
  return spots.sort((a, b) => a.at - b.at).map((s) => s.i);
}

/** Problems with the list, for development warnings. Empty = all good. */
export function checkWords(c: WordSource & Pick<TorontoContent, 'minWordsPerTurn'>, turns: number): string[] {
  const problems: string[] = [];
  const seen = new Map<string, string>();
  for (const cat of c.categories) {
    for (const text of cat.words) {
      const key = text.trim().toLowerCase();
      if (seen.has(key)) problems.push(`Duplicate word "${text}" (in ${seen.get(key)} and ${cat.label}).`);
      else seen.set(key, cat.label);
      if (text.trim().split(/\s+/).length > 4) problems.push(`"${text}" is long: keep words to one to three words.`);
    }
  }
  const total = enabledWords(c).length;
  const need = c.minWordsPerTurn * Math.max(1, turns);
  if (total < need) problems.push(`Only ${total} words are on, but ${turns} turns × ${c.minWordsPerTurn} = ${need} are wanted. Passed words will come back sooner.`);
  return problems;
}
