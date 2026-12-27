// Section 1: is a typed answer the conference theme?
// Case, punctuation and extra spaces never matter; a few typos are allowed.

/** "Who do you say that I am?!" -> "who do you say that i am" */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Letters to change, add or remove to turn a into b. */
export function editDistance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = row;
  }
  return prev[b.length];
}

/** True when the guess is one of the accepted answers, give or take `maxTypos` letters. */
export function isThemeAnswer(guess: string, accepted: readonly string[], maxTypos: number): boolean {
  const g = normalize(guess);
  if (!g) return false;
  return accepted.some((a) => {
    const want = normalize(a);
    // Fewer typos allowed on short answers, so a random short word never counts.
    const allowed = Math.min(maxTypos, Math.floor(want.length / 6));
    return editDistance(g, want) <= allowed || editDistance(g.replace(/ /g, ''), want.replace(/ /g, '')) <= allowed;
  });
}
