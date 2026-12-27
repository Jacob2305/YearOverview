// Answer matching, adapted (simplified) from the owner's Bible Dive game.
//
// Rules, in order:
//  1. Exact: the typed text equals a listed name/alias after normalising
//     (lowercase, no accents or punctuation, no leading "the").
//  2. Loose: the same once small words (the, of, and…), the prompt's
//     `ignoreWords` (e.g. river, sea) and plurals are ignored on both sides
//     ("jordan" = "Jordan River", "rivers of jordan" = "Jordan River").
//     Then the same with spaces and dashes removed ("enrogel" = "En-rogel").
//     Only counts if it points at a single answer.
//  3. Fuzzy: a close spelling (typos, swapped letters, sound-alikes such as
//     ph/f or c/k). The player is asked "Did you mean …?" first.
//     1 edit for 3–4 letters, 2 for 5–7, 3 for 8–11, 4 for longer.
//     Inputs under 3 letters must be exact. Two equally close answers =
//     ambiguous (the player is asked to be more specific).

export interface MatchAnswer { name: string; terms: string[] }

export type MatchResult =
  | { kind: 'exact'; index: number }
  | { kind: 'fuzzy'; index: number; distance: number }
  | { kind: 'ambiguous'; indexes: number[] }
  | { kind: 'no_match' }
  | { kind: 'empty' };

/** Words a player may leave out (or add) without it mattering. */
export const FILLER_WORDS = new Set(['a', 'an', 'the', 'of', 'and', 'to', 'in', 'on', 'my', 'some']);

export function normalize(raw: string): string {
  const words = String(raw ?? '')
    .normalize('NFKD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
    .replace(/['‘’`´ʼ]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
  while (words.length > 1 && words[0] === 'the') words.shift();
  return words.join(' ');
}

/** A very small plural remover, used the same way on both sides. */
export function singular(word: string): string {
  if (word.length <= 3 || word.endsWith('ss') || word.endsWith('us') || word.endsWith('is')) return word;
  if (word.endsWith('ies')) return word.slice(0, -3) + 'y';
  if (/(ch|sh|x)es$/.test(word)) return word.slice(0, -2);
  if (word.endsWith('s')) return word.slice(0, -1);
  return word;
}

/** The loose form of a normalised term (see rule 2). Never empty unless the term is. */
export function looseKey(term: string, ignore: ReadonlySet<string>): string {
  const all = term.split(' ').filter(Boolean);
  const kept = all.filter((w) => !FILLER_WORDS.has(w) && !ignore.has(w));
  return (kept.length ? kept : all).map(singular).join(' ');
}

/** Edit distance where swapping two neighbouring letters costs 1. */
export function typoDistance(a: string, b: string, max = Infinity): number {
  if (a === b) return 0;
  const s = Array.from(a), t = Array.from(b);
  if (Math.abs(s.length - t.length) > max) return max + 1;
  if (!s.length) return t.length;
  if (!t.length) return s.length;
  let prev2 = new Array<number>(t.length + 1).fill(0);
  let prev = Array.from({ length: t.length + 1 }, (_, j) => j);
  let curr = new Array<number>(t.length + 1).fill(0);
  for (let i = 1; i <= s.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= t.length; j++) {
      const cost = s[i - 1] === t[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && s[i - 1] === t[j - 2] && s[i - 2] === t[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      curr[j] = v;
    }
    [prev2, prev, curr] = [prev, curr, prev2];
  }
  return Math.min(prev[t.length], max + 1);
}

/** A rough sound-alike spelling: ph/f, ch/k, c/k/s, z/s, y/i, doubled letters. */
export function soundSkeleton(s: string): string {
  return s
    .replace(/ph/g, 'f').replace(/ch/g, 'k').replace(/ck/g, 'k').replace(/th/g, 't')
    .replace(/[ao]e/g, 'e').replace(/q/g, 'k').replace(/c(?=[eiy])/g, 's').replace(/c/g, 'k')
    .replace(/x/g, 'ks').replace(/z/g, 's').replace(/y/g, 'i')
    .replace(/([^aeiou\s])h/g, '$1').replace(/(.)\1+/g, '$1');
}

export function maxEditsFor(term: string): number {
  const n = Array.from(term).length;
  if (n < 3) return 0;
  if (n <= 4) return 1;
  if (n <= 7) return 2;
  if (n <= 11) return 3;
  return 4;
}

export type Matcher = (input: string) => MatchResult;

/** Precompute every key for one prompt's answers and return a matcher. */
export function buildMatcher(answers: readonly MatchAnswer[], ignoreWords: readonly string[] = []): Matcher {
  const ignore = new Set(ignoreWords.map(normalize));
  const exact = new Map<string, Set<number>>();
  const loose = new Map<string, Set<number>>();
  const add = (map: Map<string, Set<number>>, key: string, i: number) => {
    if (!key) return;
    if (!map.has(key)) map.set(key, new Set());
    map.get(key)!.add(i);
  };
  const fuzzy: { key: string; skel: string; index: number; max: number }[] = [];
  answers.forEach((a, i) => {
    for (const raw of a.terms) {
      const term = normalize(raw);
      if (!term) continue;
      const lk = looseKey(term, ignore);
      add(exact, term, i);
      add(loose, lk, i);
      add(loose, lk.replace(/ /g, ''), i);
      for (const key of new Set([term, lk])) fuzzy.push({ key, skel: soundSkeleton(key), index: i, max: maxEditsFor(key) });
    }
  });
  const single = (owners?: Set<number>) => (owners && owners.size === 1 ? [...owners][0] : null);

  return (input) => {
    const term = normalize(input);
    if (!term) return { kind: 'empty' };
    const owners = exact.get(term);
    if (owners) {
      const i = single(owners);
      return i != null ? { kind: 'exact', index: i } : { kind: 'ambiguous', indexes: [...owners] };
    }
    const lk = looseKey(term, ignore);
    for (const key of [lk, lk.replace(/ /g, '')]) {
      const i = single(loose.get(key));
      if (i != null) return { kind: 'exact', index: i };
    }

    // Fuzzy: best distance per answer.
    const best = new Map<number, number>();
    for (const variant of new Set([term, lk])) {
      if (Array.from(variant).length < 3) continue;
      const vSkel = soundSkeleton(variant);
      for (const f of fuzzy) {
        if (f.max === 0) continue;
        let d = typoDistance(variant, f.key, f.max);
        if (d > 1) d = Math.min(d, typoDistance(vSkel, f.skel, f.max));
        if (d > f.max) continue;
        // Bigger corrections must start with the same sound.
        if (d >= 2 && vSkel[0] !== f.skel[0]) continue;
        if (d < (best.get(f.index) ?? Infinity)) best.set(f.index, d);
      }
    }
    if (!best.size) return { kind: 'no_match' };
    const top = Math.min(...best.values());
    const tied = [...best.entries()].filter(([, d]) => d === top).map(([i]) => i);
    if (tied.length > 1) return { kind: 'ambiguous', indexes: tied };
    return { kind: 'fuzzy', index: tied[0], distance: top };
  };
}

/**
 * Keys that more than one answer of a prompt share (exact or loose).
 * Should always be empty: the test checks every prompt.
 */
export function findCollisions(answers: readonly MatchAnswer[], ignoreWords: readonly string[] = []): string[] {
  const ignore = new Set(ignoreWords.map(normalize));
  const seen = new Map<string, number>();
  const out: string[] = [];
  answers.forEach((a, i) => {
    const keys = new Set<string>();
    for (const raw of a.terms) {
      const term = normalize(raw);
      const lk = looseKey(term, ignore);
      keys.add(term); keys.add(lk); keys.add(lk.replace(/ /g, ''));
    }
    for (const k of keys) {
      const other = seen.get(k);
      if (other != null && other !== i) out.push(`"${k}": ${answers[other].name} / ${a.name}`);
      else seen.set(k, i);
    }
  });
  return out;
}
