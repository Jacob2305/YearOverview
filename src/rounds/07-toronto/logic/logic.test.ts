import { describe, expect, it } from 'vitest';
import { content } from '../content';
import { applyAction, buildHistory, finalResult, readTurn, scoreFor, turnPoints, type Action, type TurnRec } from './cards';
import {
  judgeFor, liveTurn, makeOrder, makePlan, makeTimeline, markWindow, momentAt, naturalMs, playStartMs, readPlan, skipTurn, turnCount,
} from './turns';
import { checkWords, enabledWords, makeDeck } from './words';

const words = enabledWords(content);
const people = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, connected: true }));
const names = (n: number) => Object.fromEntries(people(n).map((p) => [p.id, p.name]));

describe('turn order', () => {
  it('everyone gets a turn, with even and uneven teams of 2 to 6', () => {
    for (const sizes of [[2, 2], [3, 3], [4, 4], [6, 6], [2, 3], [3, 5], [4, 6], [2, 6], [5, 6, 4]]) {
      const turns = turnCount(sizes);
      expect(turns).toBe(Math.max(...sizes));
      for (const [t, size] of sizes.entries()) {
        const order = makeOrder('seed', `t${t}`, people(size).map((p) => p.id));
        const plan = makePlan(order, names(size), turns);
        expect(plan.seq).toHaveLength(turns);
        for (const p of people(size)) expect(plan.seq).toContain(p.id);
        // Smaller teams: some go twice, from the front of the order.
        plan.seq.forEach((id, k) => expect(id).toBe(order[k % size]));
        expect(plan.names[0]).toBe(names(size)[plan.seq[0]]);
      }
    }
  });

  it('the judge is the next person up, or the next connected teammate', () => {
    const team = people(4);
    const plan = makePlan(['p0', 'p1', 'p2', 'p3'], names(4), 4);
    expect(judgeFor(plan, 0, team)).toBe('p1');
    expect(judgeFor(plan, 3, team)).toBe('p0'); // wraps to the front
    const p1Off = team.map((p) => (p.id === 'p1' ? { ...p, connected: false } : p));
    expect(judgeFor(plan, 0, p1Off)).toBe('p2');
    expect(judgeFor(makePlan(['p0'], names(1), 1), 0, people(1))).toBeNull(); // alone: tap halves
  });

  it('"Skip my turn" swaps with the next person, and only the guesser can do it', () => {
    const team = people(3);
    const plan = makePlan(['p0', 'p1', 'p2'], names(3), 3);
    expect(skipTurn(plan, 0, 'p1', team)).toBeUndefined();
    const s = skipTurn(plan, 0, 'p0', team)!;
    expect(s.seq).toEqual(['p1', 'p0', 'p2']);
    expect(s.names).toEqual(['P1', 'P0', 'P2']);
    // Last turn: the teammate with the fewest turns takes it.
    const last = skipTurn(plan, 2, 'p2', team)!;
    expect(last.seq[2]).not.toBe('p2');
    expect(readPlan({ seq: { 0: 'a', 1: 'b' }, names: ['A', 'B'] })).toEqual({ seq: ['a', 'b'], names: ['A', 'B'] });
  });
});

describe('decks', () => {
  it('two teams do not get the same order', () => {
    const a = makeDeck(words, 'room:toronto:0:t1');
    const b = makeDeck(words, 'room:toronto:0:t2');
    expect(a).toHaveLength(words.length);
    expect([...a].sort((x, y) => x - y)).toEqual(words.map((_, i) => i));
    expect(a).not.toEqual(b);
    expect(a.slice(0, 10)).not.toEqual(b.slice(0, 10));
    expect(makeDeck(words, 'room:toronto:0:t1')).toEqual(a); // same seed, same order on every phone
  });

  it('mixes the categories evenly', () => {
    const deck = makeDeck(words, 'mix');
    for (let start = 0; start + 20 <= deck.length; start += 20) {
      const cats = new Set(deck.slice(start, start + 20).map((i) => words[i].category));
      expect(cats.size).toBeGreaterThanOrEqual(4);
    }
  });

  it('a team never repeats a word', () => {
    const deck = makeDeck(words, 'no-repeat');
    // 6 turns of 15 marks each (got and pass mixed) + one unmarked card per turn.
    const recs: TurnRec[] = Array.from({ length: 6 }, (_, k) => ({
      v: 15, c: 15, r: Object.fromEntries(Array.from({ length: 15 }, (_, i) => [String(i), (i + k) % 3 ? 'g' : 'p'])),
    }));
    const h = buildHistory(deck, 'no-repeat', recs, 6);
    const seen = h.turns.flat().map((x) => x.word);
    expect(seen).toHaveLength(96);
    expect(new Set(seen).size).toBe(seen.length);
  });

  it('when every word is used, the passed ones come back reshuffled', () => {
    const deck = [0, 1, 2, 3];
    const h = buildHistory(deck, 's', [{ v: 4, c: 4, r: { 0: 'g', 1: 'p', 2: 'g', 3: 'p' } }, { v: 2, c: 2, r: { 0: 'g', 1: 'g' } }], 2);
    expect(h.turns[0].map((x) => x.word)).toEqual([0, 1, 2, 3, ...h.turns[0].slice(4).map((x) => x.word)]);
    const again = [...h.turns[0].slice(4), ...h.turns[1]].map((x) => x.word);
    expect(again.every((w) => w === 1 || w === 3 || w === -1)).toBe(true);
    expect(h.turns[1].filter((x) => x.mark === 'g')).toHaveLength(Math.min(2, h.turns[1].length));
  });

  it('the real word list has no duplicates and enough words for 6 turns', () => {
    expect(checkWords(content, 6)).toEqual([]);
    const dup = { ...content, categories: [...content.categories, { id: 'x', enabled: true, emoji: '', label: 'X', words: ['anchor'] }] };
    expect(checkWords(dup, 1).some((p) => p.includes('Duplicate'))).toBe(true);
    expect(checkWords({ ...content, minWordsPerTurn: 100 }, 6).some((p) => p.includes('words are on'))).toBe(true);
    const off = { ...content, categories: content.categories.map((c) => ({ ...c, enabled: c.id === 'trip' })) };
    expect(enabledWords(off).every((w) => w.category === 'trip')).toBe(true);
  });
});

describe('marking cards', () => {
  const tl = makeTimeline(content, 4, 0);
  const inTurn = (k: number) => playStartMs(tl, k) + 5000;

  it('judge and tilt firing together count once', () => {
    let rec: TurnRec | null = null;
    const judge: Action = { turn: 0, card: 0, kind: 'got' };
    const tilt: Action = { turn: 0, card: 0, kind: 'pass' }; // same card, a moment later
    rec = applyAction(rec, judge, 'open')!;
    expect(applyAction(rec, tilt, 'open')).toBeUndefined();
    expect(rec).toEqual({ v: 1, c: 1, r: { 0: 'g' } });
  });

  it('undo restores the right card and score', () => {
    let rec: TurnRec = { v: 0, c: 0 };
    rec = applyAction(rec, { turn: 0, card: 0, kind: 'got' }, 'open')!;
    rec = applyAction(rec, { turn: 0, card: 1, kind: 'got' }, 'open')!;
    const deck = makeDeck(words, 'undo');
    const before = buildHistory(deck, 'undo', [rec], 1);
    expect(turnPoints(before.turns[0])).toBe(2);
    rec = applyAction(rec, { turn: 0, card: 2, kind: 'undo' }, 'open')!;
    const after = buildHistory(deck, 'undo', [rec], 1);
    expect(rec.c).toBe(1);
    expect(turnPoints(after.turns[0])).toBe(1);
    expect(after.current).toBe(deck[1]); // the word that was wrongly marked is back
    expect(applyAction({ v: 0, c: 0 }, { turn: 0, card: 0, kind: 'undo' }, 'open')).toBeUndefined();
    // A stale undo (card already moved on) does nothing.
    expect(applyAction(rec, { turn: 0, card: 5, kind: 'undo' }, 'open')).toBeUndefined();
  });

  it('a late action from the previous turn is ignored', () => {
    const late = inTurn(1); // turn 1 is playing
    expect(markWindow(tl, 0, late)).toBe('closed');
    expect(applyAction({ v: 3, c: 3 }, { turn: 0, card: 3, kind: 'got' }, markWindow(tl, 0, late))).toBeUndefined();
    expect(markWindow(tl, 1, late)).toBe('open');
    // Before a turn starts its words cannot be marked either.
    expect(markWindow(tl, 2, late)).toBe('closed');
  });

  it('allows 1 extra second to mark the last word GOT IT (not PASS)', () => {
    const end = playStartMs(tl, 0) + tl.playMs;
    expect(markWindow(tl, 0, end + 500)).toBe('grace');
    expect(liveTurn(tl, end + 500)).toEqual({ turn: 0, window: 'grace' });
    expect(applyAction(null, { turn: 0, card: 0, kind: 'got' }, 'grace')).toBeTruthy();
    expect(applyAction(null, { turn: 0, card: 0, kind: 'pass' }, 'grace')).toBeUndefined();
    expect(markWindow(tl, 0, end + 1500)).toBe('closed');
  });

  it('reads Firebase-shaped records (no r when empty, objects for arrays)', () => {
    expect(readTurn(null)).toEqual({ v: 0, c: 0 });
    expect(readTurn({ v: 2, c: 2, r: { 0: 'g', 1: 'p', 2: 'bad' } })).toEqual({ v: 2, c: 2, r: { 0: 'g', 1: 'p' } });
  });
});

describe('timeline', () => {
  it('60 s turns + 12 s to switch: about 5 min for 4, 7 min for 6', () => {
    expect(naturalMs(content, 4) / 60000).toBeCloseTo(5, 0);
    expect(naturalMs(content, 6) / 60000).toBeCloseTo(7.4, 0);
  });

  it('walks get ready -> play for each turn, then the end', () => {
    const tl = makeTimeline(content, 2, 0);
    expect(momentAt(tl, 0)).toMatchObject({ kind: 'ready', turn: 0 });
    expect(momentAt(tl, 12_500)).toMatchObject({ kind: 'play', turn: 0 });
    expect(momentAt(tl, 72_500)).toMatchObject({ kind: 'ready', turn: 1 });
    expect(momentAt(tl, 144_500)).toMatchObject({ kind: 'end' });
    expect(momentAt(tl, tl.totalMs)).toEqual({ kind: 'done' });
  });

  it('untimed: a long safety cap never stretches the turns, the round is done after the last one', () => {
    const natural = makeTimeline(content, 4, 0);
    const capped = makeTimeline(content, 4, 20 * 60_000);
    expect(capped).toEqual(natural);
    expect(natural.playMs).toBe(content.turnSeconds * 1000);
    expect(natural.totalMs).toBe(naturalMs(content, 4));
    // Turns back to back: turn k starts k × (ready + play) after the first.
    expect(playStartMs(natural, 3) - playStartMs(natural, 0)).toBe(3 * (natural.readyMs + natural.playMs));
    expect(momentAt(natural, natural.totalMs - 1).kind).toBe('end');
    expect(momentAt(natural, natural.totalMs)).toEqual({ kind: 'done' });
  });

  it('shrinks evenly for fast dev timers', () => {
    const tl = makeTimeline(content, 4, naturalMs(content, 4) * 0.15);
    expect(tl.playMs).toBeCloseTo(9000);
    expect(tl.totalMs).toBeCloseTo(naturalMs(content, 4) * 0.15);
  });
});

describe('score', () => {
  it('averages are fair for different team sizes', () => {
    // A team of 3 and a team of 6 both play 6 turns (the largest team).
    // Same words per turn = same score, whoever had more people.
    expect(scoreFor(content, 30, 6)).toEqual(scoreFor(content, 30, 6));
    expect(scoreFor(content, 5 * 6, 6).score).toBe(50);
    expect(scoreFor(content, 10 * 6, 6).score).toBe(100);
    expect(scoreFor(content, 99, 6).score).toBe(100); // capped
    expect(scoreFor(content, 0, 0).turns).toBe(1);
  });

  it('final result: points, average, best turn and the most passed word', () => {
    const deck = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
    const recs: TurnRec[] = [{ v: 3, c: 3, r: { 0: 'g', 1: 'p', 2: 'g' } }, { v: 4, c: 4, r: { 0: 'g', 1: 'g', 2: 'g', 3: 'p' } }];
    const h = buildHistory(deck, 's', recs, 2);
    const plan = { seq: ['a', 'b'], names: ['Emily', 'Josh'] };
    const r = finalResult(content, h, plan, words, 2);
    expect(r.stats).toEqual({ points: 5, turns: 2, avg: 2.5, bestTurn: 3 });
    expect(r.score).toBe(25);
    expect(r.awards?.[0]).toBe('🏆 Best turn: Josh 3');
    expect(r.awards?.[1]).toBe(`😅 Most passed word: ${words[1].text}`);
    expect(r.awards?.every((a) => a.length <= 60)).toBe(true);
  });
});
