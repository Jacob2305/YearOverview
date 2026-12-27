// Keeping one team's pretend computer in sync. Uses RoundNet only (no Firebase here).
//
// - The computer is ONE shared value ("pc"). Every tap is one transaction:
//   applyAction(current, action, now) (it settles first). Actions SET values,
//   so two people tapping the same button at once agree.
// - My own taps show at once (optimistic), then the transaction result or the
//   next snapshot replaces them.
// - Taps are also sent (small, throttled) with sendState, so teammates see a
//   ripple with my name where I tapped.
import type { RoundNet } from '../types';
import type { AvContent } from './content';
import { applyAction, createPC, normalize, settle } from './logic/pc';
import type { Action, Move, PC } from './logic/types';

export const PC_KEY = 'pc';

/** Firebase refuses `undefined`; JSON drops it. */
const clean = <T>(x: T): T => JSON.parse(JSON.stringify(x));

export interface PcSync {
  /** The computer as I should see it at play time `now` (null before it exists). */
  view(now: number): PC | null;
  /** Tap something. Returns false if it changes nothing. */
  act(m: Move): boolean;
  /** Make the computer if nobody has yet. */
  ensure(): void;
  /** We saw the finish at `now`: save it, so a late tap from a phone a little behind cannot undo it. */
  seal(now: number): void;
  dispose(): void;
}

export function createPcSync(o: {
  net: RoundNet;
  content: AvContent;
  seed: string;
  teamSize: () => number; // read once, when the computer is made
  clock: () => number;    // play time in ms
  onChange?: () => void;  // something new arrived (re-render)
}): PcSync {
  const me = o.net.me.id;
  let server: PC | null = null;
  let pending: { a: Action; now: number; id: number }[] = [];
  let nextId = 0;
  let alive = true;
  let cache: { at: number; pc: PC | null; dirty: boolean } = { at: -1, pc: null, dirty: true };

  const create = () => createPC({ content: o.content, seed: o.seed, teamSize: o.teamSize() });

  const adopt = (raw: unknown) => {
    if (!raw || !alive) return;
    const pc = normalize(raw);
    if (server && pc.rev < server.rev) return; // older copy
    server = pc;
    cache.dirty = true;
    o.onChange?.();
  };
  const unsub = o.net.onShared(o.net.me.teamId, (shared) => adopt(shared[PC_KEY]));

  const view = (now: number): PC | null => {
    if (!cache.dirty && Math.abs(now - cache.at) < 50) return cache.pc;
    let pc = server;
    if (pc) {
      for (const p of pending) {
        const r = applyAction(pc, p.a, p.now);
        if (r.ok) pc = r.state;
      }
      pc = settle(pc, now);
    }
    cache = { at: now, pc, dirty: false };
    return pc;
  };

  return {
    view,
    act(m) {
      const now = o.clock();
      const a = { ...m, by: me } as Action;
      const base = view(now);
      if (!base || !applyAction(base, a, now).ok) return false;
      const id = ++nextId;
      pending.push({ a, now, id });
      cache.dirty = true;
      const done = () => { pending = pending.filter((p) => p.id !== id); cache.dirty = true; o.onChange?.(); };
      o.net.updateShared<PC>(PC_KEY, (cur) => {
        const r = applyAction(cur ? normalize(cur) : create(), a, now);
        return r.ok ? clean(r.state) : undefined;
      })
        .then(({ value }) => { done(); adopt(value); })
        .catch(() => done());
      return true;
    },
    ensure() {
      o.net.updateShared<PC>(PC_KEY, (cur) => (cur ? undefined : clean(create())))
        .then(({ value }) => adopt(value))
        .catch(() => {});
    },
    seal(now) {
      o.net.updateShared<PC>(PC_KEY, (cur) => {
        if (!cur) return undefined;
        const before = normalize(cur);
        const after = settle(before, now);
        return before.fin < 0 && after.fin >= 0 ? clean(after) : undefined;
      }).then(({ value }) => adopt(value)).catch(() => {});
    },
    dispose() { alive = false; unsub(); },
  };
}

// ---------------------------------------------------------------------------
// Tap ripples: where each teammate tapped (x, y from 0 to 1 on the screen).

export interface TapMark { id: string; name: string; x: number; y: number; n: number }

export function createTaps(net: RoundNet, onTap: (t: TapMark) => void) {
  let n = 0;
  let lastSent = 0;
  const seen = new Map<string, number>();
  const unsub = net.onStates(net.me.teamId, (states) => {
    for (const [id, raw] of Object.entries(states)) {
      if (id === net.me.id || !raw || typeof raw !== 'object') continue;
      const s = raw as { x: number; y: number; n: number; t: number };
      if (seen.get(id) === s.n) continue;
      seen.set(id, s.n);
      if (Math.abs(net.serverNow() - s.t) > 2500) continue; // an old tap
      const name = net.teammates.find((m) => m.id === id)?.name ?? '?';
      onTap({ id, name, x: s.x, y: s.y, n: s.n });
    }
  });
  return {
    /** Send my tap (at most 5 a second). */
    send(x: number, y: number) {
      const t = performance.now();
      if (t - lastSent < 200) return;
      lastSent = t;
      net.sendState({ x: Math.round(x * 1000) / 1000, y: Math.round(y * 1000) / 1000, n: ++n, t: net.serverNow() });
    },
    dispose: unsub,
  };
}
