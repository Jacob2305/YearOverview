import { describe, expect, it } from 'vitest';
import { applyPatch, makePatch } from './patch';

const wellFormed = (s: string) => !/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/.test(s);

describe('screen patches', () => {
  it('rebuilds the new page from the key frame', () => {
    const pairs: [string, string][] = [
      ['', ''], ['', 'abc'], ['abc', ''], ['abc', 'abc'], ['aaaa', 'aa'], ['aa', 'aaaa'],
      ['<b>⏱ 42</b><i>x</i>', '<b>⏱ 41</b><i>x</i>'],
    ];
    for (const [a, b] of pairs) expect(applyPatch(a, makePatch(a, b))).toBe(b);
  });
  it('sends only what changed', () => {
    const big = 'x'.repeat(5000);
    expect(makePatch(`${big}1${big}`, `${big}2${big}`).mid).toBe('2');
  });
  it('never cuts an emoji in half (Firebase only takes whole characters)', () => {
    const emoji = ['😀', '😁', '🎀', '🐀', 'a', '👑'];
    for (const x of emoji) for (const y of emoji) {
      const p = makePatch(`<${x}>${x}`, `<${y}>${y}${x}`);
      expect(wellFormed(p.mid)).toBe(true);
      expect(applyPatch(`<${x}>${x}`, p)).toBe(`<${y}>${y}${x}`);
    }
  });
});
