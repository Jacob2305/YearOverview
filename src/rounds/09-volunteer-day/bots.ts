// Bots for the Lab: each one is a pretend phone with its own RoundNet and
// its own GardenSync, so to the round a bot looks exactly like a teammate.
// Skill (0..1) sets how fast they react, how often they pick the wrong
// tool and how greedy they are with planting.
import type { RoundNet } from '../types';
import type { VolunteerDayContent } from './content';
import { createGardenSync, type GardenSync } from './sync';
import { TOOL_FOR, TOOLS, type Tool } from './logic/types';

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export class Bot {
  readonly sync: GardenSync;
  private busyUntil = 0;
  private plan: { i: number; tool: Tool } | null = null;
  private tool: Tool = 'seed';
  private rnd: () => number;

  constructor(
    private c: VolunteerDayContent,
    readonly net: RoundNet,
    private o: { seed: string; gardenMs: number; players: () => number; clock: () => number; noDeath: () => boolean; skill: () => number; teamBots: () => number },
    n: number,
  ) {
    let s = 1234 + n * 999;
    this.rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    this.sync = createGardenSync({ net, content: c, seed: o.seed, gardenMs: o.gardenMs, players: o.players, clock: o.clock, noDeath: o.noDeath });
  }

  dispose() { this.sync.dispose(); }

  step(perf: number) {
    this.sync.tick();
    const now = this.o.clock();
    if (now < 0 || perf < this.busyUntil) return;
    const skill = this.o.skill();
    // Carry out the planned tap.
    if (this.plan) {
      const { i, tool } = this.plan;
      this.plan = null;
      this.tool = tool;
      const r = this.sync.tap(i, tool, now);
      this.busyUntil = perf + (r.code === 'wrong' ? this.c.wrongToolMs : 80);
      if (r.code === 'pick') this.busyUntil = perf + lerp(320, 140, skill);
      return;
    }
    const views = this.sync.views(now);
    // Most urgent need first, with some randomness so bots spread out.
    let best: { i: number; tool: Tool; score: number } | null = null;
    const consider = (i: number, tool: Tool, left: number) => {
      const score = left + this.rnd() * 3000;
      if (!best || score < best.score) best = { i, tool, score };
    };
    let busyTrees = 0;
    const empties: number[] = [];
    views.forEach((v, i) => {
      if (v.status === 'growing' || v.status === 'fruiting') busyTrees++;
      if (v.status === 'empty') empties.push(i);
      if (v.req) consider(i, TOOL_FOR[v.req.kind], v.req.deadline - now);
      if (v.weed) consider(i, 'glove', v.weed.killAt - now - 3000);
      if (v.status === 'fruiting') consider(i, this.tool, 6000);
    });
    const want = Math.min(25, Math.round(lerp(0.8, 2.2, skill) * (this.o.teamBots() + 1)));
    if (empties.length && busyTrees < want && (!best || (best as { score: number }).score > 4000)) {
      best = { i: empties[Math.floor(this.rnd() * empties.length)], tool: 'seed', score: 0 };
    }
    if (!best) { this.busyUntil = perf + 200; return; }
    const pick = best as { i: number; tool: Tool };
    let tool = pick.tool;
    // Sometimes the wrong tool.
    if (this.rnd() < lerp(0.25, 0.02, skill)) tool = TOOLS[Math.floor(this.rnd() * TOOLS.length)];
    const switching = tool !== this.tool ? lerp(400, 120, skill) : 0;
    const reaction = lerp(1400, 300, skill) * (0.7 + 0.6 * this.rnd());
    this.plan = { i: pick.i, tool };
    this.busyUntil = perf + reaction + switching;
  }
}

/** One timer drives every bot. Returns stop. */
export function runBots(bots: Bot[], paused: () => boolean): () => void {
  const id = setInterval(() => {
    if (paused()) return;
    const perf = performance.now();
    for (const b of bots) b.step(perf);
  }, 50);
  return () => clearInterval(id);
}
