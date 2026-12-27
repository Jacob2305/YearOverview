import { describe, expect, it } from 'vitest';
import { content } from './content';
import {
  editDistance, everyoneDone, finalResult, judge, newerRecord, normalize, readRecord, recordKey, stageOf, teamRows,
  withAnswer, withDone, withMiss, withWrong, type PlayerRecord,
} from './logic';
import { createFakeNet } from '../../ui/fakeNet';

const team = [
  { id: 'a', name: 'Amy', connected: true },
  { id: 'b', name: 'Ben', connected: true },
  { id: 'c', name: 'Cy', connected: false },
];

describe('answer matching', () => {
  it('normalizes case, spaces and punctuation', () => {
    expect(normalize('  Phil. ')).toBe('phil');
    expect(normalize('Phil-lip!')).toBe('phillip');
    expect(editDistance('philip', 'phillip')).toBe(1);
  });
  it('accepts Phillip, Philip and Phil in any case, with punctuation', () => {
    for (const g of ['Phillip', 'phillip', ' PHILLIP ', 'Philip', 'philip!', 'Phil', 'phil', 'PHIL :)', 'Phil.']) expect(judge(g, content), g).toBe('right');
  });
  it('allows one typo on Phillip only', () => {
    for (const g of ['Phillipp', 'Fhillip', 'Phllip', 'Phiilip', 'Pillip']) expect(judge(g, content), g).toBe('right');
    for (const g of ['Phi', 'Phill', 'Pil', 'Fil', 'Phillips2x']) expect(judge(g, content), g).toBe('wrong');
  });
  it('rejects other names and empty input', () => {
    for (const g of ['Daniel', 'Peter', 'Philippa', 'Samuel']) expect(judge(g, content), g).toBe('wrong');
    expect(judge('', content)).toBe('empty');
    expect(judge('  ?! ', content)).toBe('empty');
  });
});

describe('a player record', () => {
  it('goes question → miss → reveal → done', () => {
    let r: PlayerRecord | null = null;
    expect(stageOf(r)).toBe('question');
    r = withWrong(r, 'Amy')!; r = withWrong(r, 'Amy')!;
    expect(r.w).toBe(2);
    expect(stageOf(r)).toBe('question');
    r = withAnswer(r, 'Amy', false)!;
    expect(stageOf(r)).toBe('miss');
    expect(withWrong(r, 'Amy')).toBeUndefined(); // no more wrong tries after the answer
    expect(withDone(r, 'Amy')).toBeUndefined(); // Done needs Yes/No first
    r = withMiss(r, 'Amy', 'no')!;
    expect(stageOf(r)).toBe('reveal');
    expect(withMiss(r, 'Amy', 'yes')).toBeUndefined(); // only once
    r = withDone(r, 'Amy')!;
    expect(stageOf(r)).toBe('done');
    expect(r).toMatchObject({ n: 'Amy', w: 2, s: true, m: 'no', d: true });
  });
  it('"Tell me!" also moves on, and is remembered', () => {
    const r = withAnswer(null, 'Amy', true)!;
    expect(r.t).toBe(true);
    expect(stageOf(r)).toBe('miss');
    expect(withMiss(null, 'Amy', 'yes')).toBeUndefined(); // Yes/No needs the answer first
  });
  it('restores after a reload: the newer copy wins, junk is ignored', () => {
    const older = withAnswer(null, 'Amy', false)!;
    const newer = withMiss(older, 'Amy', 'yes')!;
    expect(newerRecord(older, newer)).toBe(newer);
    expect(newerRecord(newer, older)).toBe(newer);
    expect(newerRecord(null, older)).toBe(older);
    expect(newerRecord(older, null)).toBe(older);
    expect(readRecord('x')).toBeNull();
    expect(readRecord({ n: 'x' })).toBeNull();
    expect(readRecord(newer)).toEqual(newer);
  });
  it('keys are safe for the shared store', () => {
    expect(recordKey('abc123')).toBe('p-abc123');
    expect(recordKey('a.b/c$d')).toBe('p-a_b_c_d');
  });
});

describe('team done and result', () => {
  const doneRec = withDone(withMiss(withAnswer(null, 'x', false)!, 'x', 'yes')!, 'x')!;
  it('offline teammates without a record do not count', () => {
    const rows = teamRows({}, team);
    expect(rows.map((r) => r.id)).toEqual(['a', 'b']);
  });
  it('finished when every online teammate is done', () => {
    let rows = teamRows({ [recordKey('a')]: doneRec }, team);
    expect(everyoneDone(rows)).toBe(false);
    rows = teamRows({ [recordKey('a')]: doneRec, [recordKey('b')]: doneRec }, team);
    expect(everyoneDone(rows)).toBe(true);
  });
  it('an offline teammate who started shows up but does not hold the team up', () => {
    const rows = teamRows({ [recordKey('a')]: doneRec, [recordKey('b')]: doneRec, [recordKey('c')]: withWrong(null, 'Cy')! }, team);
    expect(rows.map((r) => r.id)).toEqual(['a', 'b', 'c']);
    expect(everyoneDone(rows)).toBe(true);
  });
  it('nobody online is never "everyone done"', () => {
    expect(everyoneDone(teamRows({}, [{ id: 'a', name: 'A', connected: false }]))).toBe(false);
  });
  it('score is always 0, detail counts who answered', () => {
    const rows = teamRows({ [recordKey('a')]: doneRec, [recordKey('b')]: withMiss(withAnswer(null, 'Ben', true)!, 'Ben', 'no')! }, [...team, { id: 'd', name: 'Dee', connected: true }]);
    expect(finalResult(rows, content)).toMatchObject({ score: 0, detail: '2/3 answered', stats: { answered: 2, done: 1 } });
    expect(finalResult(teamRows({}, team), content).score).toBe(0);
  });
});

describe('records over the (fake) network', () => {
  it('each player writes their own key; a teammate sees it', async () => {
    const fake = createFakeNet({ teams: [{ id: 't', name: 'T', color: '#f00', symbol: '1', members: team.slice(0, 2) }] });
    const a = fake.netFor('a'), b = fake.netFor('b');
    let seen: Record<string, unknown> = {};
    b.onShared('t', (s) => { seen = s; });
    await a.updateShared<PlayerRecord>(recordKey('a'), (cur) => withAnswer(cur, 'Amy', false));
    await a.updateShared<PlayerRecord>(recordKey('a'), (cur) => withMiss(cur, 'Amy', 'yes'));
    await new Promise((r) => setTimeout(r, 20));
    expect(stageOf(readRecord(seen[recordKey('a')]))).toBe('reveal');
    expect(teamRows(seen, b.teammates).map((r) => r.stage)).toEqual(['reveal', 'question']);
  });
});
