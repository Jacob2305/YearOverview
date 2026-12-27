// Keeping one team's kitchen in sync. Uses RoundNet only (no Firebase here).
//
// - The kitchen is ONE shared value ("kitchen"). Every Grab/Work is one
//   transaction: applyAction(settle(current, now), action, now). If two
//   players grab the same thing, exactly one gets it.
// - My own action shows at once (optimistic), then the transaction result or
//   the next snapshot replaces it.
// - Positions are separate: sent ~8 times a second while moving, drawn
//   ~150 ms behind and smoothed.
import type { RoundNet } from '../types';
import { applyAction, createKitchen, normalize, settle, type KitchenContent } from './logic/kitchen';
import type { Action, DevItem, HintCode, Kitchen, RecipeId, TileKey } from './logic/types';

export const KITCHEN_KEY = 'kitchen';

/** Firebase refuses `undefined`; JSON drops it. */
const clean = <T>(x: T): T => JSON.parse(JSON.stringify(x));

/** What a player can do (the sync adds who and an action number). */
export type MyAction =
  | { type: 'grab'; tile: TileKey }
  | { type: 'work'; tile: TileKey }
  | { type: 'stopWork' }
  | { type: 'devSpawn'; item: DevItem }
  | { type: 'devOrder'; recipe: RecipeId }
  | { type: 'devSpoil' };

export interface KitchenSync {
  /** The kitchen as I should see it now (shared state + my pending actions), or null before it exists. */
  view(now: number): Kitchen | null;
  /** Do something. Answers at once from my own copy; the network may still say no later (onRejected). */
  act(a: MyAction): { ok: boolean; hint?: HintCode };
  /** A teammate went offline: put their things down (safe if several phones do it). */
  dropFor(playerId: string, near: TileKey): void;
  /** Make the kitchen if nobody has yet. */
  ensure(): void;
  dispose(): void;
}

export function createKitchenSync(o: {
  net: RoundNet;
  content: KitchenContent;
  seed: string;
  kitchenMs: number;
  plan?: string; // fixed recipe plan (the practice kitchen), else from the seed
  players: () => number; // team size, read when the kitchen is made
  clock: () => number; // kitchen time in ms
  onRejected?: (hint: HintCode) => void; // my action lost a race
}): KitchenSync {
  const me = o.net.me.id;
  let server: Kitchen | null = null;
  let pending: { a: Action; now: number; seq: number }[] = [];
  let seq = Date.now(); // keeps growing even after a reload
  let cache: { at: number; k: Kitchen | null; dirty: boolean } = { at: -1, k: null, dirty: true };
  let alive = true;

  const create = () => createKitchen({ content: o.content, seed: o.seed, players: o.players(), kitchenMs: o.kitchenMs, plan: o.plan });

  const adopt = (raw: unknown) => {
    if (!raw || !alive) return;
    const k = normalize(raw);
    if (server && k.rev < server.rev) return; // older copy
    server = k;
    // Drop my pending actions the shared state already has.
    const done = k.acts[me] ?? 0;
    pending = pending.filter((p) => p.seq > done);
    cache.dirty = true;
  };

  const unsub = o.net.onShared(o.net.me.teamId, (shared) => adopt(shared[KITCHEN_KEY]));

  const view = (now: number): Kitchen | null => {
    // Settling is cheap but not free: redo it at most ~10 times a second.
    if (!cache.dirty && Math.abs(now - cache.at) < 100) return cache.k;
    let k = server;
    if (k) {
      for (const p of pending) {
        const r = applyAction(k, p.a, p.now);
        if (r.ok) k = r.state;
      }
      k = settle(k, now);
    }
    cache = { at: now, k, dirty: false };
    return k;
  };

  const transact = (a: Action, now: number) =>
    o.net.updateShared<Kitchen>(KITCHEN_KEY, (cur) => {
      const base = cur ? normalize(cur) : create();
      const r = applyAction(base, a, now);
      return r.ok ? clean(r.state) : undefined;
    });

  return {
    view,
    act(partial) {
      const now = o.clock();
      const s = ++seq;
      const a = { ...partial, by: me, seq: s } as Action;
      const base = view(now);
      if (!base) return { ok: false, hint: 'notYet' };
      const local = applyAction(base, a, now);
      if (!local.ok) return { ok: false, hint: local.hint };
      pending.push({ a, now, seq: s });
      cache.dirty = true;
      transact(a, now)
        .then(({ ok, value }) => {
          pending = pending.filter((p) => p.seq !== s);
          cache.dirty = true;
          adopt(value);
          if (!ok && alive) o.onRejected?.('tooSlow');
        })
        .catch(() => {
          pending = pending.filter((p) => p.seq !== s);
          cache.dirty = true;
          if (alive) o.onRejected?.('tooSlow');
        });
      return { ok: true };
    },
    dropFor(playerId, near) {
      transact({ type: 'drop', by: playerId, near }, o.clock()).then(({ value }) => adopt(value)).catch(() => {});
    },
    ensure() {
      o.net.updateShared<Kitchen>(KITCHEN_KEY, (cur) => (cur ? undefined : clean(create())))
        .then(({ value }) => adopt(value))
        .catch(() => {});
    },
    dispose() {
      alive = false;
      unsub();
    },
  };
}

// ---------------------------------------------------------------------------
// Positions

export interface Pos { x: number; y: number; fx: number; fy: number }
interface Sample extends Pos { t: number; n: number }

export interface Positions {
  /** Call every update step with my position. Sends at most `hz` times a second, plus once on stopping. */
  update(p: Pos, moving: boolean): void;
  /** Everyone else, as they should be drawn now (about 150 ms behind). */
  others(): Map<string, Pos>;
  /** Last known position of a player (for disconnects). */
  last(id: string): Pos | null;
  dispose(): void;
}

const r2 = (v: number) => Math.round(v * 100) / 100;

export function createPositions(net: RoundNet, opts: { hz?: number; delayMs?: number } = {}): Positions {
  const gap = 1000 / (opts.hz ?? 8);
  const delay = opts.delayMs ?? 150;
  const me = net.me.id;
  const buffers = new Map<string, Sample[]>();
  let n = 0;
  let lastSent = 0;
  let wasMoving = false;
  let sentOnce = false;

  const unsub = net.onStates(net.me.teamId, (states) => {
    const t = performance.now();
    for (const [id, raw] of Object.entries(states)) {
      if (id === me || !raw || typeof raw !== 'object') continue;
      const s = raw as Sample;
      const buf = buffers.get(id) ?? [];
      if (buf.length && buf[buf.length - 1].n === s.n) continue; // nothing new
      buf.push({ x: s.x, y: s.y, fx: s.fx, fy: s.fy, n: s.n, t });
      if (buf.length > 12) buf.shift();
      buffers.set(id, buf);
    }
    // Forget players who left.
    for (const id of [...buffers.keys()]) if (!(id in states)) buffers.delete(id);
  });

  const send = (p: Pos) => {
    lastSent = performance.now();
    net.sendState({ x: r2(p.x), y: r2(p.y), fx: r2(p.fx), fy: r2(p.fy), n: ++n });
  };

  return {
    update(p, moving) {
      const now = performance.now();
      if (!sentOnce) { sentOnce = true; send(p); }
      else if (moving && now - lastSent >= gap) send(p);
      else if (!moving && wasMoving) send(p); // one last exact position on stop
      wasMoving = moving;
    },
    others() {
      const out = new Map<string, Pos>();
      const at = performance.now() - delay;
      for (const [id, buf] of buffers) {
        let pos: Pos = buf[buf.length - 1];
        for (let i = buf.length - 1; i > 0; i--) {
          const a = buf[i - 1], b = buf[i];
          if (a.t <= at && at <= b.t) {
            const f = (at - a.t) / Math.max(1, b.t - a.t);
            pos = { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, fx: b.fx, fy: b.fy };
            break;
          }
          if (i === 1 && at < a.t) pos = a;
        }
        out.set(id, pos);
      }
      return out;
    },
    last(id) {
      const buf = buffers.get(id);
      return buf?.length ? buf[buf.length - 1] : null;
    },
    dispose() { unsub(); },
  };
}
