// Talking to the other phones of a team, through RoundNet only.
//
// Two kinds of messages:
//  1. States (frequent, latest wins): where each hiker is.
//     [stage, lives, x, y, flags, seq]  (whole numbers, tiny)
//     stage: 0 = practice, 1 = the real climb. lives: how often that hiker died.
//  2. Shared keys (written once, first phone wins): team events, all times
//     on the round clock (net.roundElapsedMs, which stops while paused):
//       t-1-<trapId>-<k>   a trap's k-th go (0, 1, 2...) started at this time
//       d-1-<n>-<player>   player died for the n-th time (value: y*1000+x, or -1 = no grave)
//       c-<k>-<player>     this player reached checkpoint k (their own respawn point)
//       summit             first hiker reached the top at this time
//       top-<player>       this player reached the top
//       f-<player>-<k>     this player got k/20 of the way up (for the score)
import type { RoundNet } from '../types';
import type { DeathKind } from './traps/types';

export const FLAG = { dead: 1, away: 2, top: 4, practice: 8 } as const;
// New kinds go at the END (the position is what is sent).
export const DEATH_KINDS: DeathKind[] = ['squash', 'launch', 'bush', 'fall', 'eaten', 'bonk', 'away', 'stall', 'practice', 'shot', 'yank', 'whack', 'roll', 'spike', 'splash', 'sky', 'bang', 'cannon', 'pancake', 'restTree'];

/** Player ids as safe key parts (letters, digits, - and _). */
export const safeId = (id: string) => id.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 40);

export interface Sample { t: number; x: number; y: number }

/** What I know about another hiker. */
export interface Remote {
  id: string; // safe id
  a: number; // stage: 0 = practice, 1 = the real climb
  v: number; // how often this hiker died so far
  x: number;
  y: number;
  flags: number;
  kind: DeathKind | null;
  seq: number;
  lastChange: number; // performance.now() when a new message arrived
  awaySeen: number | null; // performance.now() when I first saw the away flag
  deadSeen: number; // performance.now() when I first saw it dead
  buf: Sample[]; // recent positions, for gliding
}

export interface MyState { a: number; v: number; x: number; y: number; flags: number; kind: DeathKind | null }

export function encodeState(s: MyState, seq: number): number[] {
  const k = s.kind ? DEATH_KINDS.indexOf(s.kind) + 1 : 0;
  return [s.a, s.v, Math.round(s.x), Math.round(s.y), s.flags | (k << 4), seq];
}

function decodeState(raw: unknown): Omit<Remote, 'id' | 'lastChange' | 'awaySeen' | 'deadSeen' | 'buf'> | null {
  // Firebase may hand arrays back as objects with "0", "1"... keys.
  const arr = Array.isArray(raw) ? raw : raw && typeof raw === 'object' ? Object.values(raw as object) : null;
  if (!arr || arr.length < 6 || !arr.every((n) => typeof n === 'number')) return null;
  const [a, v, x, y, f, seq] = arr as number[];
  const k = f >> 4;
  return { a, v, x, y, flags: f & 15, kind: k > 0 ? DEATH_KINDS[k - 1] ?? null : null, seq };
}

export interface Grave { x: number; y: number }

/** Everything known about one team, kept up to date from the net. */
export class TeamLink {
  shared: Record<string, unknown> = {};
  remotes = new Map<string, Remote>();
  gotShared = false;
  gotStates = false;
  // Parsed from `shared`:
  trapCycles = new Map<string, { k: number; at: number }>(); // trapId -> its latest go
  deaths = new Set<string>(); // "n-player"
  graves: Grave[] = [];
  checkpoints = new Map<string, number>(); // player -> furthest checkpoint reached (0 = the start)
  summitAt: number | null = null;
  tops = new Set<string>();
  far = new Map<string, number>(); // player -> k/20 of the way up
  /** My own last state as the net has it (to pick up after a reload). */
  mine: ReturnType<typeof decodeState> = null;
  private offs: (() => void)[] = [];

  constructor(readonly net: RoundNet, readonly teamId: string, private myId: string | null) {
    this.offs.push(net.onShared(teamId, (s) => this.onShared(s)));
    this.offs.push(net.onStates(teamId, (s) => this.onStates(s)));
  }

  destroy() {
    this.offs.forEach((off) => off());
    this.offs = [];
  }

  private onShared(s: Record<string, unknown>) {
    this.gotShared = true;
    this.shared = s;
    this.trapCycles.clear();
    this.deaths.clear();
    this.graves = [];
    this.checkpoints.clear();
    this.tops.clear();
    this.summitAt = null;
    this.far.clear();
    for (const [key, val] of Object.entries(s)) {
      const n = typeof val === 'number' ? val : NaN;
      let m: RegExpMatchArray | null;
      if ((m = key.match(/^t-1-(.+)-(\d+)$/))) {
        const old = this.trapCycles.get(m[1]), k = +m[2];
        if (!old || k > old.k) this.trapCycles.set(m[1], { k, at: n });
      } else if ((m = key.match(/^d-1-(\d+)-(.+)$/))) {
        this.deaths.add(`${m[1]}-${m[2]}`);
        if (n >= 0) this.graves.push({ x: n % 1000, y: Math.floor(n / 1000) });
      } else if ((m = key.match(/^c-(\d+)-(.+)$/))) {
        this.checkpoints.set(m[2], Math.max(this.checkpoints.get(m[2]) ?? 0, +m[1]));
      } else if (key === 'summit') this.summitAt = n;
      else if ((m = key.match(/^top-(.+)$/))) this.tops.add(m[1]);
      else if ((m = key.match(/^f-(.+)-(\d+)$/))) this.far.set(m[1], Math.max(this.far.get(m[1]) ?? 0, +m[2]));
    }
  }

  private onStates(s: Record<string, unknown>) {
    this.gotStates = true;
    const now = performance.now();
    const seen = new Set<string>();
    for (const [rawId, raw] of Object.entries(s)) {
      const id = safeId(rawId);
      const st = decodeState(raw);
      if (id === this.myId) { this.mine = st; continue; }
      if (!st) continue;
      seen.add(id);
      let r = this.remotes.get(id);
      if (!r) {
        r = { id, ...st, lastChange: now, awaySeen: null, deadSeen: 0, buf: [{ t: now, x: st.x, y: st.y }] };
        this.remotes.set(id, r);
      } else if (st.seq !== r.seq) {
        const jump = Math.abs(st.x - r.x) + Math.abs(st.y - r.y) > 220 || st.a !== r.a || st.v !== r.v; // respawned: no glide
        if (jump) r.buf = [];
        const last = r.buf[r.buf.length - 1];
        // After standing still a while, start the glide from where it stood.
        if (last && now - last.t > 300) r.buf.push({ t: now - 125, x: last.x, y: last.y });
        r.buf.push({ t: now, x: st.x, y: st.y });
        if (r.buf.length > 12) r.buf.splice(0, r.buf.length - 12);
        Object.assign(r, st);
        r.lastChange = now;
      }
      if (r.flags & FLAG.away) r.awaySeen ??= now; else r.awaySeen = null;
      if (r.flags & FLAG.dead) r.deadSeen ||= now; else r.deadSeen = 0;
    }
    // A phone that went offline has its state removed.
    for (const id of [...this.remotes.keys()]) if (!seen.has(id)) this.remotes.delete(id);
  }

  /** The latest go of a trap (k counts from 0), or null if it never went off. */
  trapCycle(trapId: string) {
    return this.trapCycles.get(trapId) ?? null;
  }

  /** How often a player died so far. */
  deathsOf(player: string) {
    let n = 0;
    while (this.deaths.has(`${n}-${player}`)) n++;
    return n;
  }

  /** Where a remote hiker should be drawn: `delayMs` in the past, gliding between messages. */
  glide(r: Remote, nowPerf: number, delayMs: number): { x: number; y: number } {
    const t = nowPerf - delayMs;
    const b = r.buf;
    if (!b.length) return { x: r.x, y: r.y };
    if (t <= b[0].t) return { x: b[0].x, y: b[0].y };
    for (let i = b.length - 1; i > 0; i--) {
      if (b[i - 1].t <= t) {
        const p = b[i - 1], q = b[i];
        if (t >= q.t) return { x: q.x, y: q.y };
        const f = (t - p.t) / (q.t - p.t || 1);
        return { x: p.x + (q.x - p.x) * f, y: p.y + (q.y - p.y) * f };
      }
    }
    const last = b[b.length - 1];
    return { x: last.x, y: last.y };
  }
}

/** Posts my state: ~8 times a second while moving, a final one on stop, a slow heartbeat, and at once on changes. */
export class StateSender {
  private last = 0;
  private lastKey = '';
  private wasMoving = false;
  private seq = 0;
  constructor(private net: RoundNet, private everyMs: number, private heartbeatMs: number) {}

  tick(s: MyState, moving: boolean, nowPerf: number, force = false) {
    const key = `${s.a}|${s.v}|${s.flags}|${s.kind}`;
    const changed = key !== this.lastKey;
    const due = moving ? nowPerf - this.last >= this.everyMs : this.wasMoving || nowPerf - this.last >= this.heartbeatMs;
    if (!(force || changed || due)) return;
    this.last = nowPerf;
    this.lastKey = key;
    this.wasMoving = moving;
    this.seq = (this.seq + 1) % 100000;
    this.net.sendState(encodeState(s, this.seq));
  }
}
