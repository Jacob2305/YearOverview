// The garden rules, as pure functions. No React, Firebase or canvas here.
//
//   const g = createGarden(content, cfg);
//   g.settle(plot, index, now)          -> what the plot looks like at `now`
//   g.apply(plot, index, action, now)   -> the plot after an action (or why not)
//
// A tree's life is replayed from the few saved times in the plot (when it was
// planted, when each request was met, when each weed patch was pulled). The
// requests themselves come from the round seed + plot number + planting
// number, so no phone is in charge and every phone gets the same garden.
import type { VolunteerDayContent } from '../content';
import { makeRng } from '../../../ui/rng';
import {
  KINDS, TALLY, TOOL_FOR,
  type Action, type Cfg, type Code, type Kind, type Phase, type Plot, type Request, type TallyName, type TreeView, type Weed,
} from './types';

type C = VolunteerDayContent;

export function emptyPlot(): Plot {
  return { v: 0, n: 0, at: 0, met: [], half: -1, pulled: [], fruit: 0, done: -1, lost: 0, last: null, tally: {}, dev: null, ripe: -1 };
}

const num = (x: unknown, d: number) => (typeof x === 'number' && Number.isFinite(x) ? x : d);
// Firebase drops empty arrays and may hand arrays back as {"0": .., "1": ..}.
const nums = (x: unknown): number[] =>
  Array.isArray(x) ? x.map((n) => num(n, 0)) : x && typeof x === 'object' ? Object.keys(x).sort((a, b) => +a - +b).map((k) => num((x as Record<string, unknown>)[k], 0)) : [];

/** A stored plot (or null / something odd from the network) as a proper Plot. */
export function normalize(raw: unknown): Plot {
  if (!raw || typeof raw !== 'object') return emptyPlot();
  const r = raw as Record<string, unknown>;
  const tally: Record<string, number[]> = {};
  if (r.tally && typeof r.tally === 'object') for (const [id, t] of Object.entries(r.tally)) tally[id] = nums(t);
  const last = r.last as Plot['last'];
  const dev = r.dev as Plot['dev'];
  return {
    v: num(r.v, 0), n: num(r.n, 0), at: num(r.at, 0), met: nums(r.met), half: num(r.half, -1), pulled: nums(r.pulled),
    fruit: num(r.fruit, 0), done: num(r.done, -1), lost: num(r.lost, 0),
    last: last && typeof last === 'object' && typeof last.by === 'string' ? { by: last.by, tool: String(last.tool), at: num(last.at, 0) } : null,
    tally,
    dev: dev && typeof dev === 'object' && KINDS.includes(dev.kind) ? { i: num(dev.i, 0), kind: dev.kind, at: num(dev.at, 0) } : null,
    ripe: num(r.ripe, -1),
  };
}

/** Look up a per-team-size table (1..6); other sizes use the nearest entry. */
export function bySize(table: Record<number, number>, players: number): number {
  const sizes = Object.keys(table).map(Number).sort((a, b) => a - b);
  const n = Math.max(sizes[0], Math.min(sizes[sizes.length - 1], Math.round(players) || 1));
  return table[n] ?? table[sizes[0]];
}

interface Schedule {
  grow: number[]; // growth (ms) at which request i appears
  roll: number[]; // 0..1, picks the kind of request i
  weedGap: number[]; // time between weed patches
  weedCalm: number[]; // extra wait after the calm phase
}

export type Garden = ReturnType<typeof createGarden>;

export function createGarden(c: C, cfg: Cfg) {
  const scale = Math.min(1, cfg.gardenMs / c.gardenMs);
  const calmEnd = Math.round(c.calmMs * scale);
  const rushStart = Math.round(cfg.gardenMs - c.rushMs * scale);
  const mult = bySize(c.playerMultiplier, cfg.players);
  const grace = c.lagGraceMs;
  const rr = c.rushGrowSpeed;
  // Short dev rounds squeeze growing and weeds too (answer times stay the same).
  const growMs = Math.round(c.growMs * scale);
  const weedGapMs = Math.round(c.weedGapMs * scale);

  const phaseAt = (t: number): Phase => (t < calmEnd ? 'calm' : t >= rushStart ? 'rush' : 'normal');

  // Schedules are the same every time for a (plot, planting), so keep them.
  const cache = new Map<string, Schedule>();
  const schedule = (index: number, n: number): Schedule => {
    const key = `${index}:${n}`;
    let s = cache.get(key);
    if (s) return s;
    const rng = makeRng(`${cfg.seed}:vd:${index}:${n}`);
    const base = c.requestsPerTree * mult;
    const count = Math.max(1, Math.floor(base) + (rng.next() < base - Math.floor(base) ? 1 : 0));
    const grow = [c.firstRequestMs];
    for (let i = 1; i < count; i++) grow.push(growMs * (0.1 + (0.82 * (i - 1 + 0.15 + 0.7 * rng.next())) / Math.max(1, count - 1)));
    const roll = grow.map(() => rng.next());
    const weedGap: number[] = [], weedCalm: number[] = [];
    for (let j = 0; j < 12; j++) {
      weedGap.push(Math.round(((0.6 + 0.8 * rng.next()) * weedGapMs) / mult));
      weedCalm.push(Math.round(rng.next() * weedGapMs * 0.5));
    }
    s = { grow, roll, weedGap, weedCalm };
    if (cache.size > 400) cache.clear();
    cache.set(key, s);
    return s;
  };

  /** How long it takes to grow `dG` ms of growth starting at time t (trees grow faster in rush hour). */
  const timeToGrow = (t: number, dG: number) => {
    if (dG <= 0) return 0;
    if (t >= rushStart) return dG / rr;
    const before = rushStart - t;
    return dG <= before ? dG : before + (dG - before) / rr;
  };
  /** Growth between t0 and t1 while growing. */
  const grown = (t0: number, t1: number) => {
    if (t1 <= t0) return 0;
    const normal = Math.max(0, Math.min(t1, rushStart) - t0);
    const rush = Math.max(0, t1 - Math.max(t0, rushStart));
    return normal + rush * rr;
  };

  const stageOf = (g: number) => (g >= 1 ? 4 : g >= c.stageAt.big ? 3 : g >= c.stageAt.young ? 2 : g >= c.stageAt.sprout ? 1 : 0);
  const STAGE_MIX = ['seed', 'sprout', 'young', 'big'] as const;

  /** The kind of a request, from its roll, the tree's stage and the phase. The first is always water. */
  const kindFor = (i: number, roll: number, growth: number, phase: Phase): Kind => {
    if (i === 0) return 'water';
    const mix = c.requestMix[STAGE_MIX[Math.min(3, stageOf(growth))]];
    const allowed = KINDS.filter((k) => mix[k] > 0 && (phase !== 'calm' || k === 'water' || k === 'fly'));
    if (!allowed.length) return 'water';
    const total = allowed.reduce((s, k) => s + mix[k], 0);
    let x = roll * total;
    for (const k of allowed) { x -= mix[k]; if (x < 0) return k; }
    return allowed[allowed.length - 1];
  };

  const weedTime = (s: Schedule, j: number, from: number) =>
    j >= s.weedGap.length ? Infinity : Math.max(from + s.weedGap[j], calmEnd + s.weedCalm[j]);

  /** Replay a plot's current tree up to `now`. */
  function settle(p: Plot, index: number, now: number): TreeView {
    const view: TreeView = {
      status: 'empty', n: p.n, growth: 0, stage: 0, req: null, weed: null, lastMet: null, lastPulledAt: -1,
      diedAt: -1, emptyAt: -1, ripeAt: -1, fruitLeft: 0, lost: p.lost,
    };
    if (p.n <= 0) return view;
    const s = schedule(index, p.n);
    const N = s.grow.length;
    let t = p.at, G = 0, i = 0, j = 0;
    let req: Request | null = null;
    let weed: Weed | null = null;
    let nextWeed = weedTime(s, 0, p.at);

    const finish = (status: TreeView['status']) => {
      view.status = status;
      view.growth = Math.min(1, G / growMs);
      view.stage = stageOf(view.growth);
      return view;
    };
    const die = (at: number) => {
      view.diedAt = at;
      view.emptyAt = at + c.stumpMs;
      view.lost = p.lost + 1;
      return finish(now < view.emptyAt ? 'stump' : 'empty');
    };
    const ripen = (at: number) => {
      G = growMs;
      view.ripeAt = at;
      view.fruitLeft = Math.max(0, c.fruitPerTree - p.fruit);
      finish(view.fruitLeft > 0 ? 'fruiting' : 'finished');
      view.stage = view.fruitLeft > 0 ? 4 : 5;
      return view;
    };

    for (let guard = 0; guard < 200; guard++) {
      const growing = !req && !weed;
      let tEv = Infinity;
      let ev = '';
      // Earlier lines win ties.
      const consider = (time: number, name: string) => { if (time < tEv) { tEv = time; ev = name; } };
      if (p.ripe >= 0) consider(Math.max(p.ripe, t), 'ripe');
      if (req) consider(i < p.met.length ? Math.max(p.met[i], t) : req.deadline + grace, i < p.met.length ? 'met' : 'late');
      if (weed) consider(j < p.pulled.length ? Math.max(p.pulled[j], t) : weed.killAt + grace, j < p.pulled.length ? 'pull' : 'weeds');
      if (!req && p.dev && p.dev.i === i) consider(Math.max(p.dev.at, t), 'force');
      if (growing) consider(Math.max(t, Math.round(t + timeToGrow(t, (i < N ? s.grow[i] : growMs) - G))), i < N ? 'ask' : 'grown');
      if (!weed) consider(Math.max(nextWeed, t), 'weed');

      if (tEv > now) { if (growing) G += grown(t, now); break; }
      if (growing) G += grown(t, tEv);
      t = tEv;

      if (ev === 'ripe' || ev === 'grown') return ripen(t);
      if (ev === 'ask' || ev === 'force') {
        if (ev === 'ask') G = s.grow[i];
        const kind = ev === 'force' ? p.dev!.kind : kindFor(i, s.roll[i], G / growMs, phaseAt(t));
        req = { i, kind, at: t, deadline: t + c.responseMs[phaseAt(t)], swats: 0 };
      } else if (ev === 'met' || (ev === 'late' && cfg.noDeath)) {
        view.lastMet = { kind: req!.kind, at: t };
        req = null;
        i++;
      } else if (ev === 'late') {
        return die(t);
      } else if (ev === 'weed') {
        weed = { j, at: t, killAt: t + c.weedKillMs };
      } else if (ev === 'pull' || (ev === 'weeds' && cfg.noDeath)) {
        view.lastPulledAt = t;
        weed = null;
        j++;
        nextWeed = weedTime(s, j, t);
      } else if (ev === 'weeds') {
        return die(t);
      }
    }
    if (req && p.half === req.i) req.swats = 1;
    view.req = req;
    view.weed = weed;
    return finish('growing');
  }

  const bump = (p: Plot, by: string, name: TallyName, amount = 1) => {
    const t = p.tally[by] ? [...p.tally[by]] : [];
    while (t.length < TALLY.length) t.push(0);
    t[TALLY.indexOf(name)] += amount;
    p.tally = { ...p.tally, [by]: t };
  };

  /** Apply one action at time `now`. The plot given is never changed. */
  function apply(p0: Plot, index: number, a: Action, now: number): { ok: boolean; code: Code; plot: Plot } {
    const v = settle(p0, index, now);
    const no = (code: Code) => ({ ok: false, code, plot: p0 });
    const p: Plot = { ...p0, met: [...p0.met], pulled: [...p0.pulled], v: p0.v + 1 };
    const t = Math.round(now);
    const done = (tool: string, code: Code = 'ok') => {
      if (a.by) p.last = { by: a.by, tool, at: t };
      return { ok: true, code, plot: p };
    };

    switch (a.type) {
      case 'plant': {
        if (a.n !== p0.n) return no('stale');
        if (v.status !== 'empty') return no(v.status === 'stump' ? 'none' : 'dup');
        Object.assign(p, { n: p0.n + 1, at: t, met: [], half: -1, pulled: [], fruit: 0, done: -1, dev: null, ripe: -1, lost: v.lost });
        bump(p, a.by, 'plant');
        return done('seed');
      }
      case 'meet': {
        if (a.n !== p0.n) return no('stale');
        if (v.status !== 'growing') return no('stale');
        if (a.i < p0.met.length) return no('dup');
        const req = v.req;
        if (!req || req.i !== a.i) return no('stale');
        if (TOOL_FOR[req.kind] !== a.tool) return no('wrong');
        if (a.tap > req.deadline) return no('late');
        const at = Math.round(Math.max(req.at, Math.min(now, req.deadline)));
        if (req.kind === 'fly' && c.swatsNeeded > 1 && p0.half !== a.i) {
          p.half = a.i; // first of two swats
          bump(p, a.by, 'swat');
          return done(a.tool, 'ok');
        }
        p.met.push(at);
        p.half = -1;
        bump(p, a.by, a.tool === 'swat' ? 'swat' : a.tool === 'spray' ? 'spray' : 'water');
        bump(p, a.by, 'met');
        bump(p, a.by, 'react', Math.max(0, at - req.at));
        return done(a.tool);
      }
      case 'pull': {
        if (a.n !== p0.n) return no('stale');
        if (v.status !== 'growing') return no('stale');
        if (a.j < p0.pulled.length) return no('dup');
        if (!v.weed || v.weed.j !== a.j) return no('stale');
        if (a.tap > v.weed.killAt) return no('late');
        p.pulled.push(Math.round(Math.max(v.weed.at, Math.min(now, v.weed.killAt))));
        bump(p, a.by, 'weed');
        return done('glove');
      }
      case 'pick': {
        if (a.n !== p0.n) return no('stale');
        if (v.status !== 'fruiting') return no(v.status === 'finished' ? 'dup' : 'none');
        const add = Math.max(0, Math.min(Math.floor(a.count), v.fruitLeft));
        if (add <= 0) return no('dup');
        p.fruit = p0.fruit + add;
        if (p.fruit >= c.fruitPerTree) p.done = t;
        bump(p, a.by, 'fruit', add);
        return done('pick');
      }
      case 'devForce': {
        if (v.status !== 'growing' || v.req) return no('none');
        p.dev = { i: p0.met.length, kind: a.kind, at: t };
        return { ok: true, code: 'ok', plot: p };
      }
      case 'devRipe': {
        if (v.status === 'empty') Object.assign(p, { n: p0.n + 1, at: t, met: [], half: -1, pulled: [], fruit: 0, done: -1, dev: null, lost: v.lost });
        else if (v.status !== 'growing') return no('none');
        p.ripe = t;
        return { ok: true, code: 'ok', plot: p };
      }
    }
  }

  return { cfg, content: c, settle, apply, phaseAt, calmEnd, rushStart, schedule };
}
