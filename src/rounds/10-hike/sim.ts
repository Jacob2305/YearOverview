// The game rules for ONE phone (mine, or a bot's in the Lab). No drawing here.
// Each phone moves its own hiker, decides only its own death, and shares
// team events (trap went off, died, checkpoint, summit) through RoundNet.
// Times are on the round clock (net.roundElapsedMs), which stops while paused.
//
// Nobody runs out of lives: when you die you come back after respawnMs at
// YOUR OWN last checkpoint (a rest stop or a small 🚩 flag you walked past).
// Nobody else moves when you die. The hike is over when every online
// teammate is at the top.
import type { NetPlayer, RoundNet } from '../types';
import type { HikeContent } from './content';
import type { DeathKind, TrapEnv } from './traps/types';
import { FLAG, StateSender, TeamLink, safeId } from './sync';
import { getWorld, trapElapsed, trapReady, type PlacedTrap, type World } from './world';
import { inCircle, pushOut, type Blocker } from './engine/collisions';

/** Dev-only knobs from the Lab (all off in the real game). */
export interface LabFlags {
  godMode: boolean; // cannot die
  showHitboxes: boolean;
  fps: boolean;
  startSection: number; // 0, 1 or 2: my checkpoint is at least this rest stop
  skipPractice: boolean;
  zoomOut?: boolean; // see much more of the map (for tuning the layout)
}
export const noLab: LabFlags = { godMode: false, showHitboxes: false, fps: false, startSection: 0, skipPractice: false, zoomOut: false };

export type Phase = 'loading' | 'practice' | 'play' | 'finished';

export interface Me {
  x: number;
  y: number;
  alive: boolean;
  kind: DeathKind | null;
  diedAt: number; // round ms
  moving: boolean;
  still: boolean;
  top: boolean;
}

export interface Toast { text: string; until: number }

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** How long the practice is, given the round length. */
export function practiceLength(c: HikeContent, durationMs: number) {
  if (durationMs >= c.practiceMs + 60_000) return c.practiceMs;
  return Math.round((durationMs * c.practiceMs) / (c.practiceMs + c.roundMs));
}

export class HikerSim {
  readonly world: World;
  readonly team: TeamLink;
  readonly myId: string;
  me: Me;
  phase: Phase = 'loading';
  stage = 0; // 0 = practice, 1 = the real climb
  v = 0; // how often I died in the real climb
  checkpoint = 0; // my own respawn point: 0 = the start, k = world.checkpoints[k - 1]
  input = { x: 0, y: 0 };
  hidden = false;
  toasts: Toast[] = [];
  wouldDieUntil = 0;
  respawnAt = 0; // round ms when I come back (while dead)
  result: { score: number; detail: string } | null = null;
  readonly practiceMs: number;

  private locals = new Map<string, Record<string, number>>();
  private practiceStarts = new Map<string, number>();
  private optimisticCycle = new Map<string, { k: number; at: number }>();
  /** What blocks walking right now (standing trap trees, a shut gate...), from the last step. */
  solids: Blocker[] = [];
  private sent = new Set<string>();
  private bestS = 0; // furthest I got along the trail
  private bestOf = new Map<string, number>(); // furthest each teammate was seen
  myS = 0; // how far along the trail I am now
  private practiceRespawnAt = 0;
  private playStartPerf = 0;
  private created = performance.now();
  private sender: StateSender;

  constructor(readonly c: HikeContent, readonly net: RoundNet, readonly durationMs: number, readonly lab: LabFlags = noLab) {
    this.world = getWorld(c);
    this.myId = safeId(net.me.id);
    this.team = new TeamLink(net, net.me.teamId, this.myId);
    this.sender = new StateSender(net, c.sendEveryMs, c.heartbeatMs);
    this.practiceMs = lab.skipPractice ? 0 : practiceLength(c, durationMs);
    const p0 = c.paths.practice[0];
    this.me = { x: p0[0], y: p0[1], alive: true, kind: null, diedAt: 0, moving: false, still: true, top: false };
  }

  destroy() {
    this.team.destroy();
  }

  now() {
    return this.net.roundElapsedMs();
  }

  // ------------------------------------------------------------ team --
  /** Teammates in a fixed order (same on every phone), me included. */
  members(): NetPlayer[] {
    const list = this.net.teammates;
    if (!list.some((p) => safeId(p.id) === this.myId)) list.push({ id: this.net.me.id, name: this.net.me.name, connected: true });
    return list.sort((a, b) => (a.id < b.id ? -1 : 1));
  }

  isTop(id: string) {
    return id === this.myId ? this.me.top : this.team.tops.has(id);
  }

  /** Is this teammate still climbing AND here (online, not away too long)? The hike waits for them. */
  stillClimbing(p: NetPlayer, perf = performance.now()): boolean {
    const id = safeId(p.id);
    if (this.isTop(id)) return false;
    if (id === this.myId) return true;
    if (!p.connected) return false;
    const r = this.team.remotes.get(id);
    if (!r) return perf - this.playStartPerf < this.c.staleMs; // give a phone a moment to show up
    if (r.flags & FLAG.top) return false;
    if (perf - r.lastChange > this.c.staleMs) return false;
    if (r.awaySeen != null && perf - r.awaySeen > this.c.awayDeadMs) return false;
    return true;
  }

  /** The teammates the score counts: online ones, and anyone who made it up. */
  counted() {
    return this.members().filter((p) => p.connected || safeId(p.id) === this.myId || this.team.tops.has(safeId(p.id)));
  }

  /** Other living hikers' latest positions (for traps like the bridge). */
  others() {
    const out: { x: number; y: number }[] = [];
    for (const r of this.team.remotes.values()) {
      if (r.a === this.stage && !(r.flags & (FLAG.dead | FLAG.away))) out.push({ x: r.x, y: r.y });
    }
    return out;
  }

  // ------------------------------------------------------------ input --
  setHidden(hidden: boolean) {
    this.hidden = hidden;
    if (hidden) this.input = { x: 0, y: 0 };
    this.send(true);
  }

  killMe(kind: DeathKind = 'squash') {
    if (this.me.alive && !this.me.top) this.die(kind, true);
  }

  /** Lab only: back to my checkpoint right now. */
  respawnNow() {
    if (this.phase !== 'play' || this.me.top) return;
    this.checkpoint = Math.max(this.checkpoint, this.minCheckpoint());
    if (!this.me.alive) this.v++;
    this.respawn();
  }

  /** ms since a trap's latest go for my team, or null (never, or it reset). */
  trapE(t: PlacedTrap): number | null {
    if (this.phase === 'practice') {
      const ps = this.practiceStarts.get(t.def.id);
      return ps == null ? null : this.now() - ps;
    }
    return trapElapsed(t, this.latestCycle(t)?.at, this.now());
  }

  /** The latest go of a trap: the team's, or my own if it is newer (not echoed back yet). */
  private latestCycle(t: PlacedTrap) {
    const team = this.team.trapCycle(t.def.id);
    const mine = this.optimisticCycle.get(t.def.id);
    return mine && (!team || mine.k > team.k) ? mine : team;
  }

  /** Lab only: jump my hiker to a spot (to test one encounter). */
  teleport(x: number, y: number) {
    if (this.phase !== 'play' || !this.me.alive) return;
    this.spawnAt({ x, y }, true);
  }

  local(id: string) {
    let l = this.locals.get(id);
    if (!l) this.locals.set(id, (l = {}));
    return l;
  }

  /** Have I reached rest stop n (1, 2...) as a checkpoint? */
  reachedRestStop(n: number) {
    const k = this.world.checkpoints.findIndex((cp) => cp.restStop === n) + 1;
    return k > 0 && k <= this.checkpoint;
  }

  /** Is checkpoint k (1, 2...) mine yet? */
  hasCheckpoint(k: number) {
    return k <= this.checkpoint;
  }

  // ------------------------------------------------------------ step --
  step(dt: number) {
    const now = this.now();
    const perf = performance.now();
    if (this.phase === 'loading') {
      if (!((this.team.gotShared && this.team.gotStates) || perf - this.created > 2000)) return;
      if (now < this.practiceMs) this.enterPractice();
      else this.enterPlay(true);
    }
    if (this.phase === 'practice') {
      if (now >= this.practiceMs) this.enterPlay(false);
      else this.stepPractice(dt, now);
    }
    if (this.phase === 'play') this.stepPlay(dt, now, perf);
    this.toasts = this.toasts.filter((t) => t.until > perf);
    this.send(false);
  }

  private enterPractice() {
    this.phase = 'practice';
    this.stage = 0;
    this.spawnAt(this.practiceSpawn());
  }

  private practiceSpawn() {
    const [x, y] = this.c.paths.practice[0];
    return { x, y: y + 40 };
  }

  private enterPlay(rejoin: boolean) {
    this.phase = 'play';
    this.stage = 1;
    this.playStartPerf = performance.now();
    // After a reload: pick up my deaths, checkpoint and summit from the team's data.
    this.v = this.team.deathsOf(this.myId);
    this.checkpoint = Math.max(this.team.checkpoints.get(this.myId) ?? 0, this.minCheckpoint());
    this.locals.clear();
    const mine = this.team.mine;
    if (rejoin && mine && mine.a === 1 && mine.v === this.v && !(mine.flags & FLAG.dead)) {
      this.spawnAt({ x: mine.x, y: mine.y }, true);
    } else {
      this.spawnAt(this.checkpointPoint());
      if (!rejoin) this.toast(this.c.text.go, 2500);
    }
    this.me.top = this.team.tops.has(this.myId);
  }

  /** The lowest checkpoint the Lab's "Start at section" allows. */
  private minCheckpoint() {
    if (!this.lab.startSection) return 0;
    return this.world.checkpoints.findIndex((cp) => cp.restStop === this.lab.startSection) + 1;
  }

  private checkpointPoint() {
    if (this.checkpoint === 0) return this.world.trail.pointAt(40);
    const cp = this.world.checkpoints[this.checkpoint - 1];
    return { x: cp.x, y: cp.y };
  }

  /** Put my hiker at a spot, spread out from teammates so we do not overlap. */
  private spawnAt(pt: { x: number; y: number }, exact = false) {
    let { x, y } = pt;
    if (!exact) {
      const list = this.members();
      const i = Math.max(0, list.findIndex((p) => safeId(p.id) === this.myId));
      x += (i - (list.length - 1) / 2) * 26;
    }
    const p = this.world.trail.constrain(x, y, this.c.hikerRadius, this.phase === 'practice');
    this.me = { x: p.x, y: p.y, alive: true, kind: null, diedAt: 0, moving: false, still: true, top: this.me.top && this.phase === 'play' };
    this.myS = this.phase === 'practice' ? 0 : this.world.trail.progress(p.x, p.y);
  }

  /** Back to life at my own checkpoint. */
  private respawn() {
    this.spawnAt(this.checkpointPoint());
    this.locals.clear(); // this phone's memory of the traps (e.g. the shooter's aim) starts fresh
    this.respawnAt = 0;
    this.send(true);
  }

  private toast(text: string, ms = 2200) {
    this.toasts.push({ text, until: performance.now() + ms });
  }

  private once(key: string, value: number) {
    if (this.sent.has(key)) return;
    this.sent.add(key);
    this.net.setOnce(key, value).catch(() => this.sent.delete(key));
  }

  private die(kind: DeathKind, force = false) {
    if (!this.me.alive) return;
    if (this.lab.godMode && !force) {
      this.wouldDieUntil = performance.now() + 700;
      return;
    }
    const now = this.now();
    this.me.alive = false;
    this.me.kind = kind;
    this.me.diedAt = now;
    this.me.moving = false;
    if (this.phase === 'practice') {
      this.practiceRespawnAt = now + 1300;
      return;
    }
    const grave = kind === 'away' || kind === 'stall' ? -1 : Math.max(0, Math.round(this.me.y)) * 1000 + Math.max(0, Math.min(999, Math.round(this.me.x)));
    this.once(`d-1-${this.v}-${this.myId}`, grave);
    this.respawnAt = now + this.c.respawnMs;
    this.send(true);
  }

  private move(dt: number) {
    let ix = this.hidden ? 0 : this.input.x, iy = this.hidden ? 0 : this.input.y;
    const mag = Math.hypot(ix, iy);
    if (mag > 1) { ix /= mag; iy /= mag; }
    const sp = (this.c.hikerSpeed * dt) / 1000;
    // Walls slide you along the trail edge.
    const r = this.c.hikerRadius, practice = this.phase === 'practice';
    let p = this.world.trail.constrain(this.me.x + ix * sp, this.me.y + iy * sp, r, practice);
    // Standing trees, shut gates and boulders block you too.
    if (this.solids.length) {
      p = pushOut(p.x, p.y, r, this.solids);
      p = this.world.trail.constrain(p.x, p.y, r, practice);
      p = pushOut(p.x, p.y, r, this.solids);
    }
    this.me.x = p.x;
    this.me.y = p.y;
    this.me.moving = mag > 0.15;
    this.me.still = mag < 0.25;
  }

  private runTrap(t: PlacedTrap, dt: number, now: number, others: { x: number; y: number }[]) {
    const me = this.me;
    let e = this.trapE(t);
    // Ready to go off: never went off, re-armed after its last go, or reset.
    if (trapReady(t, e) && me.alive && !me.top && t.trig.r > 0 && inCircle(me.x, me.y, t.trig.x, t.trig.y, t.trig.r)) {
      e = 0;
      if (this.phase === 'practice') this.practiceStarts.set(t.def.id, now);
      else {
        // The next go: t-1-<trap>-<k>. If two phones write the same k, the first wins.
        const k = (this.latestCycle(t)?.k ?? -1) + 1;
        this.optimisticCycle.set(t.def.id, { k, at: now });
        this.once(`t-1-${t.def.id}-${k}`, now);
      }
    }
    const env: TrapEnv = {
      e, now, dt, others,
      me: me.alive && !me.top ? { x: me.x, y: me.y, r: this.c.hikerRadius, still: me.still } : null,
      local: this.local(t.def.id),
      rearm: this.c.rearmMs,
    };
    const kind = t.type.update?.(t.def, env);
    if (kind && env.me) this.die(t.def.harmless ? 'practice' : kind);
    const solid = t.type.solids?.(t.def, env);
    if (solid) for (const b of solid) this.solids.push(b);
  }

  private stepPractice(dt: number, now: number) {
    if (!this.me.alive && now >= this.practiceRespawnAt) this.spawnAt(this.practiceSpawn());
    if (this.me.alive) this.move(dt);
    this.solids = [];
    for (const t of this.world.practiceTraps) {
      const e = this.trapE(t);
      if (e != null && e > (t.rearm || 4000)) this.practiceStarts.delete(t.def.id); // reset for another go
      this.runTrap(t, dt, now, []);
    }
  }

  private stepPlay(dt: number, now: number, perf: number) {
    const c = this.c;
    const me = this.me;

    // Dead long enough: back at my own checkpoint (nobody else moves).
    if (!me.alive && now >= this.respawnAt) {
      this.v++;
      this.respawn();
    }

    // How far each teammate got (for the score).
    for (const r of this.team.remotes.values()) {
      if (r.a === 1 && !(r.flags & FLAG.dead)) this.bestOf.set(r.id, Math.max(this.bestOf.get(r.id) ?? 0, this.world.trail.progress(r.x, r.y)));
    }

    // Finished: I am at the top and nobody here is still climbing.
    if (this.me.top && this.members().every((p) => !this.stillClimbing(p, perf))) {
      this.finish();
      return;
    }

    if (this.me.alive && !this.me.top) {
      this.move(dt);
      this.myS = this.world.trail.progress(this.me.x, this.me.y);
    }
    const others = this.others();
    this.solids = [];
    for (const t of this.world.traps) {
      const b = t.box;
      if (b[2] < this.me.x - 600 || b[0] > this.me.x + 600 || b[3] < this.me.y - 600 || b[1] > this.me.y + 600) continue;
      this.runTrap(t, dt, now, others);
    }

    const m = this.me;
    if (m.alive && !m.top) {
      this.bestS = Math.max(this.bestS, this.myS);
      // My own checkpoints (only forwards).
      this.world.checkpoints.forEach((cp, i) => {
        const k = i + 1;
        if (k <= this.checkpoint || this.myS < cp.s - 10 || Math.hypot(m.x - cp.x, m.y - cp.y) > cp.r) return;
        this.checkpoint = k;
        this.once(`c-${k}-${this.myId}`, now);
        this.toast(c.text.checkpoint, 2200);
      });
      // Summit.
      const top = this.world.trail.summit;
      if (Math.hypot(m.x - top.x, m.y - top.y) <= c.summitRadius) {
        m.top = true;
        this.once(`top-${this.myId}`, now);
        if (this.team.summitAt == null) this.once('summit', now);
        this.toast(c.text.topYou, 2500);
      }
      // Milestones, so every phone knows how far I got even if messages drop.
      const k = Math.min(20, Math.floor((20 * this.bestS) / this.world.length));
      if (k > (this.team.far.get(this.myId) ?? 0)) this.once(`f-${this.myId}-${k}`, 1);
    }
  }

  private send(force: boolean) {
    if (this.phase === 'loading') return;
    const me = this.me;
    const flags = (me.alive ? 0 : FLAG.dead) | (this.hidden ? FLAG.away : 0) | (me.top ? FLAG.top : 0) | (this.phase === 'practice' ? FLAG.practice : 0);
    this.sender.tick({ a: this.stage, v: this.v, x: me.x, y: me.y, flags, kind: me.kind }, me.moving && me.alive, performance.now(), force);
  }

  // ------------------------------------------------------------ score --
  /** Round over (everyone here is at the top, or time up). Safe to call twice. */
  finish() {
    if (this.phase !== 'finished') {
      this.phase = 'finished';
      this.result = this.score();
    }
    return this.result!;
  }

  tops() {
    return this.team.tops.size + (this.me.top && !this.team.tops.has(this.myId) ? 1 : 0);
  }

  /** The whole team's deaths so far. */
  deaths() {
    return this.team.deaths.size;
  }

  /** How far up one hiker got, 0..1 (at the top = 1). */
  climbOf(id: string) {
    if (this.isTop(id)) return 1;
    const s = Math.max(id === this.myId ? this.bestS : this.bestOf.get(id) ?? 0, ((this.team.far.get(id) ?? 0) / 20) * this.world.length);
    return clamp01(s / this.world.length);
  }

  /** The team's average climb, 0..1. */
  climb() {
    const list = this.counted();
    return list.reduce((sum, p) => sum + this.climbOf(safeId(p.id)), 0) / Math.max(1, list.length);
  }

  score(): { score: number; detail: string } {
    const c = this.c, s = c.score;
    const size = Math.max(1, this.counted().length);
    const tops = this.tops();
    const deaths = this.deaths();
    const perHiker = deaths / size;
    const deathFactor = clamp01((s.maxDeaths - perHiker) / Math.max(1, s.maxDeaths - s.freeDeaths));
    const climb = this.climb();
    const pts = climb * (s.topShare + s.fewDeaths * deathFactor);
    const everyone = tops >= size;
    const detail = (everyone ? c.text.resultSummit : c.text.resultPartial)
      .replace('{tops}', String(tops)).replace('{size}', String(size))
      .replace('{deaths}', String(deaths)).replace('{pct}', String(Math.round(climb * 100)));
    return { score: Math.max(0, Math.min(100, Math.round(pts))), detail };
  }

  /** For the host screen: percent up the trail and a short note. */
  progress(): { percent: number; note: string } {
    const note = this.c.text.progressNote
      .replace('{tops}', String(this.tops())).replace('{size}', String(this.counted().length)).replace('{deaths}', String(this.deaths()));
    return { percent: Math.round(this.climb() * 100), note };
  }
}
