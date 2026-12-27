import { describe, expect, it } from 'vitest';
import { content as c } from '../content';
import { createGarden, emptyPlot, normalize, type Garden } from './garden';
import { createPropClock } from './clock';
import { awards, gardenStats, roundScore } from './scoring';
import { TALLY, TOOL_FOR, TOOLS, type Action, type Plot, type Tool, type TreeView } from './types';
import { makeRng } from '../../../ui/rng';

const cfg = { seed: 'test-seed', players: 4, gardenMs: 180_000 };
const g = createGarden(c, cfg);
const NORMAL = 40_000; // a time in the "everything unlocked" phase

function must(r: { ok: boolean; code: string; plot: Plot }, what = 'action') {
  expect(r.ok, `${what}: ${r.code}`).toBe(true);
  return r.plot;
}
const plant = (gg: Garden, p: Plot, idx: number, t: number, by = 'A') => must(gg.apply(p, idx, { type: 'plant', by, n: p.n }, t), 'plant');
const meet = (p: Plot, v: TreeView, tool: Tool, by: string, t: number, tap = t): Action =>
  ({ type: 'meet', by, tool, n: p.n, i: v.req!.i, tap });

/** Answer whatever the tree needs right now (every swat a fly needs). */
function serve(gg: Garden, p: Plot, idx: number, t: number, opts: { weeds?: boolean } = {}): Plot {
  let v = gg.settle(p, idx, t);
  if (v.req) {
    p = must(gg.apply(p, idx, meet(p, v, TOOL_FOR[v.req.kind], 'A', t), t), v.req.kind);
    v = gg.settle(p, idx, t);
    if (v.req?.kind === 'fly' && v.req.swats > 0) p = must(gg.apply(p, idx, meet(p, v, 'swat', 'B', t), t), 'second swat');
  }
  v = gg.settle(p, idx, t);
  if (v.weed && opts.weeds !== false) p = must(gg.apply(p, idx, { type: 'pull', by: 'A', n: p.n, j: v.weed.j, tap: t }, t), 'pull');
  return p;
}

/** Step time until `pred` holds, serving needs on the way if asked. */
function until(gg: Garden, p: Plot, idx: number, t: number, pred: (v: TreeView) => boolean, serveNeeds = false, limit = 200_000) {
  for (; t < limit; t += 50) {
    if (serveNeeds) p = serve(gg, p, idx, t);
    const v = gg.settle(p, idx, t);
    if (pred(v)) return { p, t, v };
  }
  throw new Error('never happened');
}

describe('a tree’s life', () => {
  it('goes seed -> sprout -> young -> big -> fruiting -> finished', () => {
    let p = plant(g, emptyPlot(), 3, NORMAL);
    expect(g.settle(p, 3, NORMAL).status).toBe('growing');
    const stages: number[] = [];
    const kinds: string[] = [];
    let t = NORMAL;
    for (; t < NORMAL + 120_000; t += 50) {
      const v = g.settle(p, 3, t);
      if (v.req && kinds.length === p.met.length) kinds.push(v.req.kind);
      if (stages[stages.length - 1] !== v.stage) stages.push(v.stage);
      if (v.status === 'fruiting') break;
      p = serve(g, p, 3, t);
    }
    expect(stages).toEqual([0, 1, 2, 3, 4]);
    expect(kinds[0]).toBe('water');
    expect(kinds.length).toBe(g.schedule(3, 1).grow.length);
    expect(kinds.length).toBeGreaterThanOrEqual(4);
    // About 30 s of growing (+ short waits for each request), faster in rush hour only.
    expect(t - NORMAL).toBeGreaterThanOrEqual(c.growMs);
    expect(t - NORMAL).toBeLessThan(c.growMs + 15_000);
    // Fruiting is safe: nothing asks, nothing dies, however long it waits.
    const later = g.settle(p, 3, t + 500_000);
    expect(later.status).toBe('fruiting');
    expect(later.req).toBeNull();
    expect(later.weed).toBeNull();
    expect(later.fruitLeft).toBe(c.fruitPerTree);
    for (let k = 0; k < c.fruitPerTree; k++) p = must(g.apply(p, 3, { type: 'pick', by: 'A', n: p.n, count: 1 }, t + k * 100), 'pick');
    const done = g.settle(p, 3, t + 2000);
    expect(done.status).toBe('finished');
    expect(done.stage).toBe(5);
    expect(p.done).toBe(Math.round(t + (c.fruitPerTree - 1) * 100));
    expect(g.apply(p, 3, { type: 'plant', by: 'A', n: p.n }, t + 3000).ok).toBe(false);
    expect(g.settle(p, 3, t + 900_000).status).toBe('finished');
  });

  it('pauses growth while a request waits', () => {
    let p = plant(g, emptyPlot(), 0, NORMAL);
    const { t, v } = until(g, p, 0, NORMAL, (v) => !!v.req);
    const later = g.settle(p, 0, t + 3000);
    expect(later.req?.i).toBe(v.req!.i);
    expect(later.growth).toBeCloseTo(v.growth, 6);
    p = serve(g, p, 0, t + 3000);
    expect(g.settle(p, 0, t + 3500).growth).toBeGreaterThan(v.growth);
  });

  it('uses only water and flies in the calm phase, with more time to answer', () => {
    const seen = new Set<string>();
    for (let idx = 0; idx < 25; idx++) {
      let p = plant(g, emptyPlot(), idx, 0);
      for (let t = 0; t < g.calmEnd; t += 50) {
        const v = g.settle(p, idx, t);
        if (v.req && v.req.at < g.calmEnd) {
          seen.add(v.req.kind);
          expect(v.req.deadline - v.req.at).toBe(c.responseMs.calm);
        }
        if (v.status !== 'growing') break;
        p = serve(g, p, idx, t);
      }
    }
    expect([...seen].sort()).toEqual(['fly', 'water']);
  });

  it('asks for everything later, with 7 seconds to answer', () => {
    const seen = new Set<string>();
    for (let idx = 0; idx < 25; idx++) {
      let p = plant(g, emptyPlot(), idx, NORMAL);
      for (let t = NORMAL; t < NORMAL + 60_000; t += 50) {
        const v = g.settle(p, idx, t);
        if (v.req) { seen.add(v.req.kind); expect(v.req.deadline - v.req.at).toBe(c.responseMs.normal); }
        if (v.status !== 'growing') break;
        p = serve(g, p, idx, t);
      }
    }
    expect([...seen].sort()).toEqual(['fly', 'swarm', 'water']);
  });

  it('grows faster in rush hour', () => {
    const time = (start: number) => {
      const r = until(g, plant(g, emptyPlot(), 7, start), 7, start, (v) => v.status === 'fruiting', true);
      return r.t - start;
    };
    expect(time(g.rushStart)).toBeLessThan(time(NORMAL) * 0.8);
  });
});

/** A growing tree with no open request or weeds. */
function quietTree(idx = 5) {
  let p = plant(g, emptyPlot(), idx, NORMAL);
  const r = until(g, p, idx, NORMAL, (v) => v.status === 'growing' && !v.req && !v.weed && !!v.lastMet, true);
  p = r.p;
  return { p, t: r.t };
}

describe('requests and tools', () => {
  for (const kind of ['water', 'fly', 'swarm'] as const) {
    it(`${kind}: wrong tools fail, the right one works`, () => {
      const { p: p0, t } = quietTree();
      const p = must(g.apply(p0, 5, { type: 'devForce', by: 'dev', kind }, t), 'force');
      const v = g.settle(p, 5, t + 10);
      expect(v.req?.kind).toBe(kind);
      for (const tool of TOOLS) {
        if (tool === TOOL_FOR[kind]) continue;
        expect(g.apply(p, 5, meet(p, v, tool, 'A', t + 20), t + 20).code).toBe('wrong');
      }
      let q = must(g.apply(p, 5, meet(p, v, TOOL_FOR[kind], 'A', t + 20), t + 20));
      expect(g.settle(q, 5, t + 50).req).toBeNull();
      expect(q.met.length).toBe(p.met.length + 1);
    });
  }

  it('an empty plot only takes a seed; a stump takes nothing', () => {
    const p = emptyPlot();
    expect(g.apply(p, 0, { type: 'meet', by: 'A', tool: 'water', n: 0, i: 0, tap: 0 }, 0).ok).toBe(false);
    expect(plant(g, p, 0, 0).n).toBe(1);
  });
});

describe('deadlines and lag grace', () => {
  const setup = () => {
    const p = plant(g, emptyPlot(), 2, NORMAL);
    const { v, t } = until(g, p, 2, NORMAL, (v) => !!v.req);
    return { p, req: v.req!, t };
  };

  it('dies at the deadline (shown after the grace), becomes a stump, then an empty plot', () => {
    const { p, req } = setup();
    const end = req.deadline + c.lagGraceMs;
    expect(g.settle(p, 2, end - 1).status).toBe('growing');
    const stump = g.settle(p, 2, end);
    expect(stump.status).toBe('stump');
    expect(stump.lost).toBe(1);
    expect(g.settle(p, 2, end + c.stumpMs - 1).status).toBe('stump');
    expect(g.apply(p, 2, { type: 'plant', by: 'A', n: p.n }, end + 100).ok).toBe(false);
    const empty = g.settle(p, 2, end + c.stumpMs);
    expect(empty.status).toBe('empty');
    const again = plant(g, p, 2, end + c.stumpMs);
    expect(again.n).toBe(2);
    expect(again.lost).toBe(1);
    expect(g.settle(again, 2, end + c.stumpMs).lost).toBe(1);
  });

  it('a tap in time that arrives up to 400 ms late still counts', () => {
    const { p, req } = setup();
    const ok = g.apply(p, 2, { type: 'meet', by: 'A', tool: 'water', n: 1, i: req.i, tap: req.deadline - 5 }, req.deadline + 390);
    expect(ok.ok).toBe(true);
    expect(ok.plot.met[req.i]).toBe(Math.round(req.deadline)); // counted at the deadline
    expect(g.settle(ok.plot, 2, req.deadline + 5000).status).toBe('growing');
  });

  it('a tap after the deadline, or arriving after the grace, does not count', () => {
    const { p, req } = setup();
    expect(g.apply(p, 2, { type: 'meet', by: 'A', tool: 'water', n: 1, i: req.i, tap: req.deadline + 10 }, req.deadline + 20).code).toBe('late');
    expect(g.apply(p, 2, { type: 'meet', by: 'A', tool: 'water', n: 1, i: req.i, tap: req.deadline - 5 }, req.deadline + c.lagGraceMs + 1).ok).toBe(false);
  });

  it('"trees cannot die" mode answers missed requests by itself', () => {
    const safe = createGarden(c, { ...cfg, noDeath: true });
    const p = plant(safe, emptyPlot(), 2, NORMAL);
    expect(safe.settle(p, 2, NORMAL + 400_000).status).toBe('fruiting');
  });
});

describe('several players', () => {
  it('two players meeting the same request: the second does nothing, no penalty', () => {
    const p = plant(g, emptyPlot(), 4, NORMAL);
    const { v, t } = until(g, p, 4, NORMAL, (v) => !!v.req);
    const a = g.apply(p, 4, meet(p, v, 'water', 'A', t), t);
    const b = g.apply(a.plot, 4, meet(p, v, 'water', 'B', t), t + 30);
    expect(a.ok).toBe(true);
    expect(b.ok).toBe(false);
    expect(b.code).toBe('dup');
    expect(a.plot.met.length).toBe(1);
    expect(a.plot.tally.B).toBeUndefined();
  });

  it('a late tap on an old request never counts toward the next one', () => {
    let p = plant(g, emptyPlot(), 4, NORMAL);
    const first = until(g, p, 4, NORMAL, (v) => !!v.req);
    p = serve(g, p, 4, first.t);
    const second = until(g, p, 4, first.t, (v) => !!v.req && v.req.i === 1);
    const old = g.apply(p, 4, { type: 'meet', by: 'B', tool: 'water', n: 1, i: 0, tap: second.t }, second.t);
    expect(old.code).toBe('dup');
    expect(g.settle(p, 4, second.t).req?.i).toBe(1);
  });

  it('a late tap for a tree that was replanted does nothing', () => {
    const p = plant(g, emptyPlot(), 6, NORMAL);
    const { v } = until(g, p, 6, NORMAL, (v) => !!v.req);
    const dead = v.req!.deadline + c.lagGraceMs + c.stumpMs;
    const p2 = plant(g, p, 6, dead);
    const late = g.apply(p2, 6, { type: 'meet', by: 'B', tool: 'water', n: 1, i: 0, tap: v.req!.deadline - 1 }, dead + 10);
    expect(late.code).toBe('stale');
    const latePlant = g.apply(p2, 6, { type: 'plant', by: 'B', n: 1 }, dead + 10);
    expect(latePlant.code).toBe('stale');
  });

  it('one swat gets the fly; a second swat right after is not wrong', () => {
    const { p: p0, t } = quietTree(8);
    const p = must(g.apply(p0, 8, { type: 'devForce', by: 'dev', kind: 'fly' }, t));
    const v = g.settle(p, 8, t);
    const a = must(g.apply(p, 8, meet(p, v, 'swat', 'A', t + 10), t + 10));
    expect(g.settle(a, 8, t + 20).req).toBeNull();
    expect(a.tally.A[TALLY.indexOf('swat')]).toBe(1);
    // One more swat on the gone fly does nothing.
    expect(g.apply(a, 8, meet(p, v, 'swat', 'B', t + 20), t + 20).code).toBe('dup');
  });

  it('with swatsNeeded 2 the fly takes two swats, by one person or two', () => {
    const g2 = createGarden({ ...c, swatsNeeded: 2 }, cfg);
    const { p: p0, t } = quietTree(8);
    const p = must(g2.apply(p0, 8, { type: 'devForce', by: 'dev', kind: 'fly' }, t));
    const v = g2.settle(p, 8, t);
    const a = must(g2.apply(p, 8, meet(p, v, 'swat', 'A', t + 10), t + 10));
    expect(g2.settle(a, 8, t + 15).req?.swats).toBe(1);
    const b = must(g2.apply(a, 8, meet(a, v, 'swat', 'B', t + 20), t + 20));
    expect(g2.settle(b, 8, t + 30).req).toBeNull();
  });

  it('many players picking one tree never gives more than 10 fruits', () => {
    let p = must(g.apply(emptyPlot(), 9, { type: 'devRipe', by: 'dev' }, NORMAL));
    expect(g.settle(p, 9, NORMAL).status).toBe('fruiting');
    const players = ['A', 'B', 'C', 'D', 'E', 'F'];
    for (let k = 0; k < 30; k++) {
      const r = g.apply(p, 9, { type: 'pick', by: players[k % 6], n: p.n, count: 1 + (k % 3) }, NORMAL + k * 10);
      if (r.ok) p = r.plot;
    }
    expect(p.fruit).toBe(c.fruitPerTree);
    expect(g.settle(p, 9, NORMAL + 1000).status).toBe('finished');
    const picked = Object.values(p.tally).reduce((s, t) => s + t[TALLY.indexOf('fruit')], 0);
    expect(picked).toBe(c.fruitPerTree);
  });
});

describe('weeds', () => {
  it('can be there together with a request, stop growth, and the glove pulls them', () => {
    let p = plant(g, emptyPlot(), 11, NORMAL);
    // Answer requests but leave weeds alone, until weeds show up.
    let t = NORMAL;
    for (; ; t += 50) {
      const v = g.settle(p, 11, t);
      if (v.weed) break;
      if (v.req) p = serve(g, p, 11, t, { weeds: false });
    }
    let v = g.settle(p, 11, t);
    if (!v.req) { p = must(g.apply(p, 11, { type: 'devForce', by: 'dev', kind: 'water' }, t)); v = g.settle(p, 11, t); }
    expect(v.req).not.toBeNull();
    expect(v.weed).not.toBeNull();
    // Glove pulls weeds only; water answers the request only.
    expect(g.apply(p, 11, meet(p, v, 'glove', 'A', t), t).code).toBe('wrong');
    p = must(g.apply(p, 11, { type: 'pull', by: 'A', n: p.n, j: v.weed!.j, tap: t + 10 }, t + 10), 'pull');
    let w = g.settle(p, 11, t + 20);
    expect(w.weed).toBeNull();
    expect(w.req).not.toBeNull();
    p = must(g.apply(p, 11, meet(p, w, TOOL_FOR[w.req!.kind], 'A', t + 30), t + 30));
    if (g.settle(p, 11, t + 30).req) p = must(g.apply(p, 11, meet(p, w, 'swat', 'A', t + 40), t + 40));
    w = g.settle(p, 11, t + 1000);
    expect(w.growth).toBeGreaterThan(v.growth);
  });

  it('kill the tree if left for 10 seconds', () => {
    let p = plant(g, emptyPlot(), 12, NORMAL);
    let t = NORMAL;
    for (; ; t += 50) {
      const v = g.settle(p, 12, t);
      if (v.weed) break;
      if (v.req) p = serve(g, p, 12, t, { weeds: false });
    }
    const weed = g.settle(p, 12, t).weed!;
    expect(weed.killAt - weed.at).toBe(c.weedKillMs);
    // Keep answering requests; the weeds still kill it.
    let end = t;
    for (; end < weed.killAt + 1000; end += 50) {
      const v = g.settle(p, 12, end);
      if (v.status !== 'growing') break;
      if (v.req) p = serve(g, p, 12, end, { weeds: false });
    }
    expect(end).toBeGreaterThanOrEqual(weed.killAt);
    expect(g.settle(p, 12, weed.killAt + c.lagGraceMs).status).toBe('stump');
  });

  it('never appear in the calm phase or on fruiting trees', () => {
    for (let idx = 0; idx < 25; idx++) {
      let p = plant(g, emptyPlot(), idx, 0);
      for (let t = 0; t < g.calmEnd; t += 100) {
        expect(g.settle(p, idx, t).weed).toBeNull();
        p = serve(g, p, idx, t);
      }
    }
  });
});

describe('time', () => {
  it('a plot untouched for a long time still gives the right result', () => {
    const p = plant(g, emptyPlot(), 13, NORMAL);
    // Stepping slowly and jumping straight there agree.
    let stepped: TreeView | null = null;
    for (let t = NORMAL; t <= NORMAL + 60_000; t += 1000) stepped = g.settle(p, 13, t);
    const jumped = g.settle(p, 13, NORMAL + 60_000);
    expect(jumped).toEqual(stepped);
    expect(jumped.status).toBe('empty');
    expect(jumped.lost).toBe(1);
    expect(g.settle(p, 13, 10_000_000).status).toBe('empty');
  });

  it('pausing freezes every tree, resuming carries on', () => {
    let perf = 0;
    const clock = createPropClock(() => perf);
    clock.sync(NORMAL, false);
    const p = plant(g, emptyPlot(), 14, clock.read());
    const { v } = until(g, p, 14, NORMAL, (v) => !!v.req);
    // Run to just before the deadline, then pause for a whole minute.
    const before = v.req!.deadline - 1000;
    perf = 0; clock.sync(before, false);
    perf += 500; const atPause = clock.read();
    clock.sync(atPause, true);
    perf += 60_000;
    expect(clock.read()).toBe(atPause);
    expect(g.settle(p, 14, clock.read()).status).toBe('growing');
    // Resume: time goes on from where it stopped.
    clock.sync(atPause, false);
    perf += 100;
    expect(clock.read()).toBeCloseTo(atPause + 100, 6);
    perf += 1000;
    expect(g.settle(p, 14, clock.read()).status).toBe('stump');
  });

  it('two phones with the same data calculate the same garden', () => {
    const phoneA = createGarden(c, cfg);
    const phoneB = createGarden(c, { ...cfg });
    const rng = makeRng('chaos');
    let plots = Array.from({ length: 25 }, emptyPlot);
    for (let t = 0; t < 180_000; t += 37) {
      const idx = rng.int(0, 24);
      const v = phoneA.settle(plots[idx], idx, t);
      const by = rng.pick(['A', 'B', 'C']);
      let a: Action | null = null;
      if (v.status === 'empty') a = { type: 'plant', by, n: plots[idx].n };
      else if (v.status === 'fruiting') a = { type: 'pick', by, n: v.n, count: 1 };
      else if (v.weed && rng.next() < 0.3) a = { type: 'pull', by, n: v.n, j: v.weed.j, tap: t };
      else if (v.req && rng.next() < 0.5) a = { type: 'meet', by, n: v.n, i: v.req.i, tool: rng.next() < 0.8 ? TOOL_FOR[v.req.kind] : 'water', tap: t };
      if (a) {
        const r = phoneA.apply(plots[idx], idx, a, t);
        // The network turns the plot into JSON and back.
        if (r.ok) plots = plots.map((p, k) => (k === idx ? normalize(JSON.parse(JSON.stringify(r.plot))) : p));
      }
      if (t % 3700 < 37) {
        for (let k = 0; k < 25; k++) expect(phoneB.settle(plots[k], k, t)).toEqual(phoneA.settle(plots[k], k, t));
      }
    }
    const stats = gardenStats(c, 180_000, plots, plots.map((p, k) => phoneA.settle(p, k, 180_000)));
    expect(stats.points).toBeGreaterThan(0);
  });

  it('squeezes the phases to fit a shorter dev round', () => {
    const short = createGarden(c, { ...cfg, gardenMs: 30_000 });
    expect(short.calmEnd).toBeCloseTo(5000);
    expect(short.rushStart).toBeCloseTo(20_000);
    expect(short.phaseAt(25_000)).toBe('rush');
  });
});

describe('network data', () => {
  it('normalize copes with what Firebase sends back', () => {
    expect(normalize(null)).toEqual(emptyPlot());
    const p = normalize({ v: 3, n: 1, at: 5, met: { 0: 10, 1: 20 }, tally: { A: { 0: 1, 1: 2 } } });
    expect(p.met).toEqual([10, 20]);
    expect(p.pulled).toEqual([]);
    expect(p.tally.A).toEqual([1, 2]);
    expect(p.last).toBeNull();
  });
});

describe('score', () => {
  const finishedPlot = (k: number): Plot => ({ ...emptyPlot(), n: 1, at: 0, fruit: c.fruitPerTree, done: 100_000 + k, ripe: 0 });
  it('the round ends early only when all 25 are finished', () => {
    const plots = Array.from({ length: 25 }, (_, k) => finishedPlot(k));
    const views = plots.map((p, k) => g.settle(p, k, 150_000));
    const all = gardenStats(c, 180_000, plots, views);
    expect(all.allDone).toBe(true);
    // 250 fruit + 25*3 + 25 + (180 - 100.024 s) / 2
    expect(all.points).toBe(250 + 75 + 25 + Math.floor((180_000 - 100_024) / 1000 / 2));
    const almost = plots.map((p, k) => (k === 24 ? { ...p, fruit: 9, done: -1 } : p));
    const s2 = gardenStats(c, 180_000, almost, almost.map((p, k) => g.settle(p, k, 150_000)));
    expect(s2.allDone).toBe(false);
    expect(s2.points).toBe(249 + 24 * 3);
    const empty = Array.from({ length: 25 }, emptyPlot);
    expect(gardenStats(c, 180_000, empty, empty.map((p, k) => g.settle(p, k, 1))).allDone).toBe(false);
  });

  it('turns points into 0-100 with the team target', () => {
    expect(roundScore(c, c.targets[4] / 2, 4)).toBe(50);
    expect(roundScore(c, 500, 4)).toBe(100);
    expect(roundScore(c, c.targets[1], 1)).toBe(100);
    expect(roundScore(c, c.targets[6] / 2, 9)).toBe(50); // 6+ uses the 6 entry
  });

  it('gives awards to the busiest players', () => {
    const p: Plot = { ...emptyPlot(), tally: { A: [1, 5, 2, 0, 0, 3, 3, 3000], B: [0, 1, 4, 0, 2, 7, 4, 2000] } };
    const lines = awards(c, [p], [{ id: 'A', name: 'Ava' }, { id: 'B', name: 'Ben' }]);
    expect(lines).toContain(`${c.text.awards.water}: Ava (5)`);
    expect(lines).toContain(`${c.text.awards.fruit}: Ben (7)`);
    expect(lines.length).toBeLessThanOrEqual(6);
    for (const l of lines) expect(l.length).toBeLessThanOrEqual(60);
  });
});
