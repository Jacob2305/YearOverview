// Keeping one team's garden in sync. Uses RoundNet only (no Firebase here).
//
// - Each plot is its own shared key ("plot-0" ... "plot-24"), so taps on
//   different trees never fight. Every action is one transaction on one plot:
//   apply(settle(current, now), action, now). Spray does one per plot it hits.
// - "cfg" (written once, first phone wins) fixes the team size and garden
//   length for the round, so every phone uses the same rules.
// - My own actions show at once (optimistic), then the transaction result or
//   the next snapshot replaces them.
// - Quick fruit taps are sent together about every 200 ms.
import type { RoundNet } from '../types';
import type { VolunteerDayContent } from './content';
import { createGarden, emptyPlot, normalize, type Garden } from './logic/garden';
import { TOOL_FOR, type Action, type Cfg, type Code, type Kind, type Plot, type Tool, type TreeView } from './logic/types';

export const CFG_KEY = 'cfg';
export const plotKey = (i: number) => `plot-${i}`;

/** Firebase refuses `undefined`; JSON drops it. */
const clean = <T>(x: T): T => JSON.parse(JSON.stringify(x));

/** What a tap did (or will do once the network agrees). */
export type TapCode = 'plant' | 'meet' | 'pull' | 'pick' | 'wrong' | 'dup' | 'none' | 'wait';
export interface TapResult { code: TapCode; kind?: Kind | 'weed'; splash?: number[] }

export interface GardenSync {
  readonly size: number;
  /** The rules, once the round's cfg is known. */
  garden(): Garden | null;
  /** My view of a plot's data now (shared state + my actions still on their way). */
  plot(i: number): Plot;
  /** Every plot settled at `now` (cached for the same `now`). */
  views(now: number): TreeView[];
  /** Tap plot i with a tool at garden time `now`. */
  tap(i: number, tool: Tool, now: number): TapResult;
  /** Call often (every frame): sends batched fruit taps. */
  tick(): void;
  /** /dev only. */
  dev(i: number, a: { type: 'devForce'; kind: Kind } | { type: 'devRipe' }): void;
  dispose(): void;
}

export function createGardenSync(o: {
  net: RoundNet;
  content: VolunteerDayContent;
  seed: string;
  gardenMs: number;
  players: () => number; // team size, read once when cfg is written
  clock: () => number; // garden time in ms
  noDeath?: () => boolean; // /dev "trees cannot die"
  onDone?: (i: number, a: Action, ok: boolean, code: Code | 'error') => void; // a transaction finished
}): GardenSync {
  const c = o.content;
  const size = c.columns * c.rows;
  const me = o.net.me.id;
  const server: Plot[] = Array.from({ length: size }, emptyPlot);
  let pending: { id: number; i: number; a: Action; at: number }[] = [];
  const batch = Array.from({ length: size }, () => ({ count: 0, n: 0, since: 0 }));
  let cfg: Cfg | null = null;
  let rules: { g: Garden; noDeath: boolean } | null = null;
  let seq = 0;
  let alive = true;
  let cache: { now: number; views: TreeView[] } | null = null;

  const garden = (): Garden | null => {
    if (!cfg) return null;
    const noDeath = !!o.noDeath?.();
    if (!rules || rules.noDeath !== noDeath) rules = { g: createGarden(c, { ...cfg, noDeath }), noDeath };
    return rules.g;
  };

  const adopt = (i: number, raw: unknown) => {
    if (!alive || i < 0 || i >= size) return;
    const p = normalize(raw);
    if (p.v < server[i].v) return; // older copy
    server[i] = p;
    cache = null;
  };

  const unsub = o.net.onShared(o.net.me.teamId, (shared) => {
    const raw = shared[CFG_KEY] as Partial<Cfg> | undefined;
    if (raw && !cfg && typeof raw.players === 'number' && typeof raw.gardenMs === 'number') {
      cfg = { seed: o.seed, players: raw.players, gardenMs: raw.gardenMs };
    }
    for (const [key, val] of Object.entries(shared)) {
      const m = key.match(/^plot-(\d+)$/);
      if (m) adopt(+m[1], val);
    }
    cache = null;
  });
  o.net.setOnce(CFG_KEY, { players: o.players(), gardenMs: Math.round(o.gardenMs) }).catch(() => {});

  /** Server copy + my pending actions + my unsent fruit taps. */
  const plot = (i: number): Plot => {
    const g = garden();
    let p = server[i];
    if (!g) return p;
    for (const x of pending) {
      if (x.i !== i) continue;
      const r = g.apply(p, i, x.a, x.at);
      if (r.ok) p = r.plot;
    }
    const b = batch[i];
    if (b.count > 0 && b.n === p.n) {
      const r = g.apply(p, i, { type: 'pick', by: me, n: p.n, count: b.count }, o.clock());
      if (r.ok) p = r.plot;
    }
    return p;
  };

  const views = (now: number): TreeView[] => {
    if (cache && cache.now === now) return cache.views;
    const g = garden();
    const out = Array.from({ length: size }, (_, i) => (g ? g.settle(plot(i), i, now) : g0(server[i])));
    cache = { now, views: out };
    return out;
  };
  // Before cfg arrives: everything looks empty.
  const g0 = (p: Plot): TreeView => ({
    status: 'empty', n: p.n, growth: 0, stage: 0, req: null, weed: null, lastMet: null, lastPulledAt: -1,
    diedAt: -1, emptyAt: -1, ripeAt: -1, fruitLeft: 0, lost: p.lost,
  });

  const send = (i: number, a: Action, at: number) => {
    const g = garden();
    if (!g) return;
    const id = ++seq;
    pending.push({ id, i, a, at });
    cache = null;
    o.net
      .updateShared<Plot>(plotKey(i), (cur) => {
        // May run several times (and first with null): keep it pure.
        const r = g.apply(normalize(cur), i, a, o.clock());
        return r.ok ? clean(r.plot) : undefined;
      })
      .then(({ ok, value }) => {
        pending = pending.filter((x) => x.id !== id);
        cache = null;
        adopt(i, value);
        if (alive) {
          const code = ok ? 'ok' : g.apply(normalize(value), i, a, o.clock()).code;
          o.onDone?.(i, a, ok, code);
        }
      })
      .catch(() => {
        pending = pending.filter((x) => x.id !== id);
        cache = null;
        if (alive) o.onDone?.(i, a, false, 'error');
      });
  };

  const flushFruit = (i: number) => {
    const b = batch[i];
    if (b.count <= 0) return;
    const a: Action = { type: 'pick', by: me, n: b.n, count: b.count };
    b.count = 0;
    send(i, a, o.clock());
  };

  return {
    size,
    garden,
    plot,
    views,
    tap(i, tool, now) {
      const g = garden();
      if (!g || i < 0 || i >= size) return { code: 'wait' };
      const v = views(now)[i];
      const p = plot(i);
      const dupWindow = (at: number) => at >= 0 && now - at < c.duplicateMs;
      switch (v.status) {
        case 'stump':
        case 'finished':
          return { code: 'none' };
        case 'fruiting': {
          // Any tool picks fruit, and it never counts as wrong.
          const b = batch[i];
          if (b.count > 0 && b.n !== v.n) flushFruit(i);
          if (b.count === 0) b.since = performance.now();
          b.n = v.n;
          b.count++;
          cache = null;
          return { code: 'pick' };
        }
        case 'empty':
          if (tool !== 'seed') return { code: 'wrong' };
          send(i, { type: 'plant', by: me, n: p.n }, now);
          return { code: 'plant' };
        case 'growing': {
          if (v.req && TOOL_FOR[v.req.kind] === tool) {
            const kind = v.req.kind;
            send(i, { type: 'meet', by: me, tool, n: v.n, i: v.req.i, tap: now }, now);
            const splash: number[] = [];
            if (kind === 'swarm') {
              // Spray also clears swarms on the plots right beside it.
              const all = views(now);
              const col = i % c.columns, row = Math.floor(i / c.columns);
              const near = [[col - 1, row], [col + 1, row], [col, row - 1], [col, row + 1]];
              for (const [x, y] of near) {
                if (x < 0 || y < 0 || x >= c.columns || y >= c.rows) continue;
                const k = y * c.columns + x;
                const w = all[k];
                if (w.status === 'growing' && w.req?.kind === 'swarm') {
                  send(k, { type: 'meet', by: me, tool, n: w.n, i: w.req.i, tap: now }, now);
                  splash.push(k);
                }
              }
            }
            return { code: 'meet', kind, splash };
          }
          if (v.weed && tool === 'glove') {
            send(i, { type: 'pull', by: me, n: v.n, j: v.weed.j, tap: now }, now);
            return { code: 'pull', kind: 'weed' };
          }
          // Someone just did it: no penalty.
          if (tool === 'glove' && dupWindow(v.lastPulledAt)) return { code: 'dup' };
          if (v.lastMet && TOOL_FOR[v.lastMet.kind] === tool && dupWindow(v.lastMet.at)) return { code: 'dup' };
          if (tool === 'seed' && dupWindow(p.at)) return { code: 'dup' };
          return { code: 'wrong' };
        }
      }
    },
    tick() {
      const t = performance.now();
      for (let i = 0; i < size; i++) if (batch[i].count > 0 && t - batch[i].since >= c.fruitBatchMs) flushFruit(i);
    },
    dev(i, a) {
      send(i, { ...a, by: me } as Action, o.clock());
    },
    dispose() {
      alive = false;
      for (let i = 0; i < size; i++) flushFruit(i);
      unsub();
    },
  };
}
