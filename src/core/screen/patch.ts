// Live screens for spectators: a phone's page as HTML text, sent as one full
// copy (the "key" frame) and then small patches against it. Pure + tests.

/** The page = key.slice(0, a) + mid + key.slice(key.length - z). */
export interface Patch { a: number; z: number; mid: string }

const isHigh = (code: number) => code >= 0xd800 && code <= 0xdbff;
const isLow = (code: number) => code >= 0xdc00 && code <= 0xdfff;

/** What changed between the key frame and now (one block: same start, same end). Never cuts an emoji in half. */
export function makePatch(key: string, now: string): Patch {
  const max = Math.min(key.length, now.length);
  let a = 0;
  while (a < max && key.charCodeAt(a) === now.charCodeAt(a)) a++;
  if (a > 0 && isHigh(now.charCodeAt(a - 1))) a--;
  let z = 0;
  while (z < max - a && key.charCodeAt(key.length - 1 - z) === now.charCodeAt(now.length - 1 - z)) z++;
  if (z > 0 && isLow(now.charCodeAt(now.length - z))) z--;
  return { a, z, mid: now.slice(a, now.length - z) };
}

export function applyPatch(key: string, p: Patch): string {
  return key.slice(0, p.a) + p.mid + key.slice(key.length - p.z);
}
