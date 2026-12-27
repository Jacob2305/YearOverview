// Lab bots: each bot runs the same rules as a real phone (its own HikerSim on
// its own fake RoundNet), with a simple brain instead of a thumb. They walk
// up the trail, wobble, stop now and then, wait for the human, and die a lot.
// They step round trees that block the path, and use a gate's plate when
// the gate is shut.
import type { RoundNet } from '../types';
import type { HikeContent } from './content';
import { HikerSim, type LabFlags } from './sim';
import { gateOpenness } from './traps/gate';

export class Bot {
  readonly sim: HikerSim;
  offline = false;
  private careful: boolean;
  private wobble: number;
  private speed: number;
  private pauseUntil = 0;
  private nextPause: number;

  constructor(c: HikeContent, net: RoundNet, durationMs: number, flags: LabFlags, n: number) {
    this.sim = new HikerSim(c, net, durationMs, flags);
    this.careful = n % 2 === 1;
    this.wobble = n * 1.7;
    this.speed = 0.75 + ((n * 37) % 25) / 100;
    this.nextPause = performance.now() + 2000 + n * 700;
  }

  /** Joystick for this step. leaderS = how far along the trail the human is. */
  think(perf: number, leaderS: number | null) {
    const s = this.sim, me = s.me;
    const stop = { x: 0, y: 0 };
    if (!me.alive || (s.phase !== 'practice' && s.phase !== 'play')) return stop;
    if (perf < this.pauseUntil) return stop;
    if (perf > this.nextPause) {
      this.pauseUntil = perf + 300 + Math.random() * 1200;
      this.nextPause = perf + 2500 + Math.random() * 5000;
      return stop;
    }
    if (s.phase === 'practice') {
      // Wander around the practice area.
      return { x: Math.sin(perf / 1500 + this.wobble) * 0.6, y: Math.cos(perf / 1900 + this.wobble) * 0.6 };
    }
    if (leaderS != null && s.myS > leaderS + 260 && !me.top) return stop; // wait for the human
    // Careful bots stop while a proximity trap near them is going off.
    if (this.careful) {
      for (const t of s.world.traps) {
        // (Measured from the trigger circle: a cannon's tree is far from where it is set off.)
        if (t.trig.r <= 0 || Math.hypot(t.trig.x - me.x, t.trig.y - me.y) > 220) continue;
        const e = s.trapE(t);
        if (e != null && e < 1300) return stop;
      }
    }
    // A shut gate ahead: go and stand on its first plate.
    const plate = this.plateTarget();
    if (plate) {
      const dx = plate.x - me.x, dy = plate.y - me.y, d = Math.hypot(dx, dy);
      return d < 8 ? stop : { x: (dx / d) * this.speed, y: (dy / d) * this.speed };
    }
    // Head for a point a bit further along the main path, wobbling side to side.
    const trail = s.world.trail;
    const ahead = me.top ? 0 : 80;
    const p = trail.pointAt(s.myS + ahead);
    const side = Math.sin(perf / 2000 + this.wobble) * p.r * 0.5;
    const tx = p.x - p.dy * side, ty = p.y + p.dx * side;
    let dx = tx - me.x, dy = me.top ? Math.sin(perf / 900 + this.wobble) * 40 : ty - me.y;
    let len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    // Step round a tree (or rock) standing right in the way.
    for (const b of s.solids) {
      if (b.x2 != null) continue;
      const ox = b.x - me.x, oy = b.y - me.y;
      const along = ox * dx + oy * dy;
      const across = -ox * dy + oy * dx;
      if (along <= 0 || along > b.r + 50 || Math.abs(across) > b.r + s.c.hikerRadius + 4) continue;
      const away = across > 0 ? -1 : 1; // to the side it is not on
      const lx = -dy, ly = dx; // "to my left"
      dx += lx * away * 1.4;
      dy += ly * away * 1.4;
    }
    len = Math.hypot(dx, dy) || 1;
    return { x: (dx / len) * this.speed, y: (dy / len) * this.speed };
  }

  /** If a gate just ahead is shut, the plate to stand on. */
  private plateTarget() {
    const s = this.sim, me = s.me;
    for (const t of s.world.traps) {
      if (t.def.type !== 'gate') continue;
      const gy = t.def.y, py = t.def.py as number, px = t.def.px as number;
      if (me.y > gy - 10 || me.y < py - 200 || Math.abs(me.x - t.def.x) > 300) continue;
      if (gateOpenness(s.local(t.def.id)) < 0.6) return { x: px, y: py };
    }
    return null;
  }
}

/** Steps all bots on a timer (they keep going even while the page is busy drawing). */
export function runBots(bots: Bot[], leaderS: () => number | null, paused: () => boolean) {
  const stepMs = 1000 / 60;
  let last = performance.now();
  let acc = 0;
  const id = setInterval(() => {
    const now = performance.now();
    acc += Math.min(250, now - last);
    last = now;
    if (paused()) { acc = 0; return; }
    const lead = leaderS();
    while (acc >= stepMs) {
      for (const b of bots) {
        if (b.offline) continue;
        b.sim.input = b.think(now, lead);
        b.sim.step(stepMs);
      }
      acc -= stepMs;
    }
  }, 33);
  return () => {
    clearInterval(id);
    bots.forEach((b) => b.sim.destroy());
  };
}
