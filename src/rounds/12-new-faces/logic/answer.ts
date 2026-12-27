// Part 1: is the typed name right? Case, spaces and punctuation don't matter,
// and small typos are allowed. Pure, no React.

/** "  Dan-iel!! " -> "daniel" (lower case, letters/digits and single spaces only). */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // é -> e
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Typos between two words: letters changed, missing, extra or two swapped. */
export function typos(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

/**
 * True if `guess` matches one of the answers (allowing `maxTypos`), or its
 * first word matches the first answer's first word (so "Daniel W." works too).
 * Very short words get no typos ("dan" is not "daniel").
 */
export function isRightAnswer(guess: string, answers: readonly string[], maxTypos: number): boolean {
  const g = normalize(guess);
  if (!g) return false;
  const allowed = (word: string) => (word.length >= 4 ? maxTypos : 0);
  for (const a of answers) {
    const n = normalize(a);
    if (n && typos(g, n) <= allowed(n)) return true;
  }
  const first = normalize(answers[0] ?? '').split(' ')[0];
  const gFirst = g.split(' ')[0];
  return !!first && typos(gFirst, first) <= allowed(first);
}
