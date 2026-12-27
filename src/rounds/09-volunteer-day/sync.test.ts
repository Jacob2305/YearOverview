import { describe, expect, it } from 'vitest';
import { createFakeNet } from '../../ui/fakeNet';
import { content as c } from './content';
import { createGardenSync } from './sync';

const flush = () => new Promise((r) => setTimeout(r, 0));

function twoPhones(lagMs = 0) {
  const fake = createFakeNet({ lagMs, teams: [{ id: 't', name: 'T', color: '#000', symbol: '●', members: [{ id: 'A', name: 'Ava', connected: true }, { id: 'B', name: 'Ben', connected: true }] }] });
  let now = 40_000;
  const clock = () => now;
  const make = (id: string) => createGardenSync({ net: fake.netFor(id), content: c, seed: 's', gardenMs: 180_000, players: () => 2, clock });
  return { a: make('A'), b: make('B'), set: (t: number) => { now = t; }, get: () => now };
}

describe('garden sync over a RoundNet', () => {
  it('both phones see the same garden; two waterings at once count once, with no penalty', async () => {
    const { a, b, set, get } = twoPhones(30);
    const wait = () => new Promise((r) => setTimeout(r, 60));
    await wait();
    expect(a.garden()?.cfg.players).toBe(2);
    expect(a.tap(0, 'seed', get()).code).toBe('plant');
    await wait();
    expect(b.views(get())[0].status).toBe('growing');
    // Wait for the first request (water).
    let t = get();
    while (!a.views(t)[0].req) t += 50;
    set(t);
    const ra = a.tap(0, 'water', t);
    const rb = b.tap(0, 'water', t); // B has not heard about A yet
    expect(ra.code).toBe('meet');
    expect(rb.code).toBe('meet');
    await wait();
    expect(a.plot(0).met.length).toBe(1);
    expect(b.plot(0).met.length).toBe(1);
    expect(JSON.stringify(a.views(t + 100))).toBe(JSON.stringify(b.views(t + 100)));
    // A third tap right after: someone already did it, so no "wrong".
    expect(b.tap(0, 'water', t + 200).code).toBe('dup');
    a.dispose(); b.dispose();
  });

  it('fruit taps from two phones are batched and capped at 10', async () => {
    const { a, b, get } = twoPhones();
    await flush();
    a.dev(3, { type: 'devRipe' });
    await flush();
    for (let k = 0; k < 8; k++) { a.tap(3, 'water', get()); b.tap(3, 'spray', get()); }
    expect(a.views(get())[3].fruitLeft).toBe(2); // my own taps show at once
    await new Promise((r) => setTimeout(r, c.fruitBatchMs + 20));
    a.tick(); b.tick();
    await flush();
    await flush();
    expect(a.plot(3).fruit).toBe(10);
    expect(b.views(get())[3].status).toBe('finished');
    a.dispose(); b.dispose();
  });

  it('spray also clears swarms on the plots beside it', async () => {
    const { a, b, get } = twoPhones();
    await flush();
    // Plot 2 and its neighbours 1, 3 and 7 get trees with a swarm.
    for (const i of [1, 2, 3, 7]) {
      b.tap(i, 'seed', get());
    }
    await flush();
    let t = get();
    // Answer the first water on each, then force swarms.
    while (![1, 2, 3, 7].every((i) => a.views(t)[i].req)) t += 50;
    for (const i of [1, 2, 3, 7]) a.tap(i, 'water', t);
    await flush();
    for (const i of [1, 2, 3, 7]) a.dev(i, { type: 'devForce', kind: 'swarm' });
    await flush();
    const before = a.views(t + 10);
    expect([1, 2, 3, 7].every((i) => before[i].req?.kind === 'swarm')).toBe(true);
    const r = a.tap(2, 'spray', t + 10);
    expect(r.code).toBe('meet');
    expect(r.splash?.sort()).toEqual([1, 3, 7]);
    await flush();
    const after = b.views(t + 20);
    expect([1, 2, 3, 7].every((i) => !after[i].req)).toBe(true);
    a.dispose(); b.dispose();
  });
});
