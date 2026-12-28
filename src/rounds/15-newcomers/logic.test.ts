import { describe, expect, it } from 'vitest';
import { content } from './content';
import { blankVerse, clearKey, firstWord, isMatch, judge, normalize, progressNote, resultFor, scoreFor, solvedKey, teamStatus } from './logic';
import { createFakeNet } from '../../ui/fakeNet';

const card = (id: string) => content.newcomers.find((n) => n.id === id)!;
const team = [
  { id: 'a', name: 'Amy', connected: true },
  { id: 'b', name: 'Ben', connected: true },
  { id: 'c', name: 'Cy', connected: true },
  { id: 'd', name: 'Dee', connected: false },
];

describe('answer matching', () => {
  it('normalizes and finds the first word', () => {
    expect(normalize('  Sarah L. ')).toBe('sarahl');
    expect(firstWord('  Sarah Lin ')).toBe('sarah');
    expect(firstWord('')).toBe('');
  });
  it('both Sarah cards accept any Sarah, with or without a surname', () => {
    for (const id of ['sarah1', 'sarah2']) {
      for (const g of ['Sarah', 'sara', 'SARAH', 'Sarah L', 'Sarah Lin', 'sara poon', 'Sarah P', 'Sarah P.', 'Sarh']) {
        expect(judge(g, id, content), `${g} in ${id}`).toBe('right');
      }
    }
  });
  it('John and Isabella with small typos', () => {
    for (const g of ['John', 'jon', 'Johm', 'john l', 'JOHN!']) expect(judge(g, 'john', content), g).toBe('right');
    for (const g of ['Isabella', 'Isabela', 'Izabella', 'isabell', 'Isabellla']) expect(judge(g, 'isabella', content), g).toBe('right');
  });
  it('Su also takes Sue (the blanked word), but no typos on a short name', () => {
    for (const g of ['Su', 'su', 'SU', 'Sue', 'sue', 'Su L', 'Sue Lin']) expect(judge(g, 'su', content), g).toBe('right');
    for (const g of ['S', 'Sun', 'Suzy', 'Sun Lee']) expect(judge(g, 'su', content), g).toBe('wrong');
    expect(judge('Su', 'john', content)).toBe('otherCard');
    expect(judge('Sarah', 'su', content)).toBe('otherCard');
  });
  it('rejects other names', () => {
    for (const g of ['Rebekah', 'Leah', 'Abraham', 'Bella', 'Mark', 'Jo', 'Sam']) {
      for (const n of content.newcomers) expect(judge(g, n.id, content), `${g} in ${n.id}`).toBe('wrong');
    }
    expect(isMatch('', card('john'), content.typoMinLength)).toBe(false);
  });
  it("another newcomer's name in the wrong card", () => {
    expect(judge('Sarah Lin', 'john', content)).toBe('otherCard');
    expect(judge('Sarah', 'isabella', content)).toBe('otherCard');
    expect(judge('John', 'sarah1', content)).toBe('otherCard');
    expect(judge('Isabella', 'sarah2', content)).toBe('otherCard');
    expect(judge('Isabella', 'john', content)).toBe('otherCard');
  });
  it('empty answer', () => {
    expect(judge('   ', 'john', content)).toBe('empty');
    expect(judge('!!', 'sarah1', content)).toBe('empty');
  });
});

describe('verse blanking', () => {
  const nameWords = (text: string, id: string) =>
    text.split(/[^A-Za-z]+/).filter((w) => card(id).accept.some((a) => a.toLowerCase() === w.toLowerCase()));

  it('no verse still contains the name after blanking', () => {
    for (const n of content.newcomers) {
      if (!n.verse) continue;
      expect(nameWords(n.verse.text, n.id).length, `${n.verse.ref} should contain the name`).toBeGreaterThan(0);
      const blanked = blankVerse(n.verse.text, n, content.blank);
      expect(nameWords(blanked, n.id), n.verse.ref).toEqual([]);
      expect(blanked).toContain(content.blank);
    }
  });
  it('is case-insensitive, blanks every one, and keeps longer words', () => {
    const sarah = card('sarah1');
    expect(blankVerse("SARAH and sara and Sara's tent; Sarahs", sarah, '__')).toBe("__ and __ and __'s tent; Sarahs");
    expect(blankVerse('John, and Jonathan', card('john'), '__')).toBe('__, and Jonathan');
  });
  it('the two Sarah cards use different verses; Isabella has the plain clue', () => {
    expect(card('sarah1').verse!.ref).not.toBe(card('sarah2').verse!.ref);
    expect(card('isabella').verse).toBeUndefined();
    expect(card('isabella').clue).toBe("rhymes with 'acapella', sounds like bisabella");
  });
  it("Su's verse blanks \"sue\" only", () => {
    expect(blankVerse(card('su').verse!.text, card('su'), '____'))
      .toBe('If anyone wants to ____ you and take away your tunic, let him have your cloak also.');
  });
  it('five cards, worth 100 together', () => {
    expect(content.newcomers.map((n) => n.id)).toEqual(['sarah1', 'john', 'sarah2', 'su', 'isabella']);
    expect(content.newcomers.length * content.pointsPerNewcomer).toBe(100);
  });
});

describe('team status and score', () => {
  it('starts empty', () => {
    const s = teamStatus({}, team, content.newcomers);
    expect(s.solvedCount).toBe(0);
    expect(s.allSolved).toBe(false);
    expect(progressNote(s, 5, content)).toBe('0/5 named');
    expect(resultFor(s, content).score).toBe(0);
  });
  it('20 per newcomer, partial score on time up', () => {
    const s = teamStatus({ [solvedKey('sarah1')]: { by: 'Amy' }, [solvedKey('john')]: { by: 'Ben' } }, team, content.newcomers);
    expect(s.solved.sarah1.by).toBe('Amy');
    expect(progressNote(s, 5, content)).toBe('2/5 named');
    expect(resultFor(s, content)).toMatchObject({ score: 40, detail: '2/5 named', stats: { named: 2 } });
  });
  it('all named: clearing counts only online players; done when all online cleared', () => {
    const allNamed = Object.fromEntries(content.newcomers.map((n) => [solvedKey(n.id), { by: 'Amy' }]));
    let s = teamStatus({ ...allNamed, [clearKey('a')]: true, [clearKey('d')]: true }, team, content.newcomers);
    expect(s.allSolved).toBe(true);
    expect(s.clearedIds).toEqual(['a']);
    expect(s.allCleared).toBe(false);
    expect(progressNote(s, 5, content)).toBe('Clearing 1/3');
    s = teamStatus({ ...allNamed, [clearKey('a')]: true, [clearKey('b')]: true, [clearKey('c')]: true }, team, content.newcomers);
    expect(s.allCleared).toBe(true);
    expect(resultFor(s, content).score).toBe(100);
  });
  it('four of five named is not done yet', () => {
    const four = Object.fromEntries(content.newcomers.filter((n) => n.id !== 'su').map((n) => [solvedKey(n.id), { by: 'Amy' }]));
    const s = teamStatus(four, team, content.newcomers);
    expect(s.allSolved).toBe(false);
    expect(resultFor(s, content)).toMatchObject({ score: 80, detail: '4/5 named' });
  });
  it('nobody online is never "all cleared"', () => {
    expect(teamStatus({}, [{ id: 'a', name: 'A', connected: false }], content.newcomers).allCleared).toBe(false);
  });
  it('score is capped at 100', () => {
    expect(scoreFor(6, 20)).toBe(100);
    expect(scoreFor(3, 20)).toBe(60);
  });
});

describe('shared answers over the (fake) network', () => {
  it('first phone to name a card wins; a teammate sees it', async () => {
    const fake = createFakeNet({ teams: [{ id: 't', name: 'T', color: '#f00', symbol: '1', members: team.slice(0, 2) }] });
    const a = fake.netFor('a'), b = fake.netFor('b');
    let seen: Record<string, unknown> = {};
    b.onShared('t', (s) => { seen = s; });
    expect(await a.setOnce(solvedKey('john'), { by: 'Amy' })).toBe(true);
    expect(await b.setOnce(solvedKey('john'), { by: 'Ben' })).toBe(false);
    await new Promise((r) => setTimeout(r, 20));
    expect(teamStatus(seen, b.teammates, content.newcomers).solved.john.by).toBe('Amy');
  });
});
