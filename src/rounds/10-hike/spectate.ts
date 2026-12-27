// Watching once I am at the top: start on my own team, swipe between the
// hikers still climbing, or switch to another team (one other team at a
// time is listened to).
import type { HikerSim } from './sim';
import type { Shown } from './draw';
import { FLAG, TeamLink, safeId } from './sync';

export class Spectator {
  teamId: string;
  target: string | null = null; // safe id of the hiker followed
  private link: TeamLink | null = null; // another team's link

  constructor(private sim: HikerSim) {
    this.teamId = sim.net.me.teamId;
  }

  get own() {
    return this.teamId === this.sim.net.me.teamId;
  }

  destroy() {
    this.link?.destroy();
    this.link = null;
  }

  home() {
    if (!this.own) this.destroy();
    this.teamId = this.sim.net.me.teamId;
    this.target = null;
  }

  shown(): Shown {
    if (this.own || !this.link) return { link: this.sim.team, stage: this.sim.stage, members: this.sim.members(), sim: this.sim };
    const team = this.sim.net.teams.find((t) => t.id === this.teamId);
    const members = [...(team?.members ?? [])].sort((a, b) => (a.id < b.id ? -1 : 1));
    const anyPractice = [...this.link.remotes.values()].some((r) => r.flags & FLAG.practice);
    return { link: this.link, stage: anyPractice ? 0 : 1, members, sim: null };
  }

  teamName() {
    return this.sim.net.teams.find((t) => t.id === this.teamId)?.name ?? '';
  }

  otherTeams() {
    return this.sim.net.teams.filter((t) => t.id !== this.sim.net.me.teamId);
  }

  /** Cycle: my team -> each other team -> my team. */
  switchTeam() {
    const ids = [this.sim.net.me.teamId, ...this.otherTeams().map((t) => t.id)];
    const next = ids[(ids.indexOf(this.teamId) + 1) % ids.length];
    this.destroy();
    this.teamId = next;
    this.target = null;
    if (!this.own) this.link = new TeamLink(this.sim.net, next, null);
  }

  /** Hikers of the team on screen still climbing, in a fixed order. */
  living() {
    const s = this.shown();
    const out: { id: string; name: string }[] = [];
    for (const m of s.members) {
      const id = safeId(m.id);
      const r = s.link.remotes.get(id);
      if (r && r.a === s.stage && !(r.flags & FLAG.top)) out.push({ id, name: m.name });
    }
    return out;
  }

  next(dir: number) {
    const list = this.living();
    if (!list.length) { this.target = null; return; }
    const i = list.findIndex((p) => p.id === this.target);
    this.target = list[(i + dir + list.length) % list.length].id;
  }

  /** Where the camera should look, or null to stay. */
  targetPos(perf: number, delayMs: number) {
    const list = this.living();
    if (!list.some((p) => p.id === this.target)) this.target = list[0]?.id ?? null;
    if (!this.target) return null;
    const s = this.shown();
    const r = s.link.remotes.get(this.target);
    return r ? s.link.glide(r, perf, delayMs) : null;
  }

  targetName() {
    return this.living().find((p) => p.id === this.target)?.name ?? null;
  }
}
