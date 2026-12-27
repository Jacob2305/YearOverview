// Each encounter can be beaten when you know the trick (and the naive way
// gets you killed). These walk a real HikerSim (the same rules as a phone)
// with a scripted joystick on a fake network and a fake round clock.
// If you move a trap in content.ts, a test here may need its route updated.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFakeNet } from '../../ui/fakeNet';
import { content } from './content';
import { HikerSim, noLab } from './sim';

const STEP = 1000 / 60;

afterEach(() => { vi.restoreAllMocks(); });

function setup(players = 1) {
  let t = 0;
  // The phones' own timers (sending positions, staleness) follow the same fake clock.
  const base = performance.now();
  vi.spyOn(performance, 'now').mockImplementation(() => base + t);
  const members = Array.from({ length: players }, (_, i) => ({ id: `p${i}`, name: `P${i}`, connected: true }));
  const fake = createFakeNet({ teams: [{ id: 't1', name: 'Team', color: '#000', symbol: '', members }] });
  fake.setClock(() => t);
  const sims = members.map((m) => new HikerSim(content, fake.netFor(m.id), 260_000, { ...noLab, skipPractice: true }));
  const sim = sims[0];
  const step = () => {
    t += STEP;
    for (const s of sims) s.step(STEP);
  };
  step();
  const api = {
    sim,
    sims,
    step,
    now: () => t,
    /** Stand still for ms. */
    wait(ms: number) {
      sim.input = { x: 0, y: 0 };
      for (let k = 0; k < ms / STEP; k++) step();
      return sim.me.alive;
    },
    /** Wait until the round clock, inside a cycle of `period`, is at `at` ms. */
    waitPhase(period: number, at: number) {
      sim.input = { x: 0, y: 0 };
      while ((((t % period) + period) % period) < at - 10 || (((t % period) + period) % period) > at + 10) step();
      return sim.me.alive;
    },
    /** Walk in straight lines through the points at `speed` (0..1 of full speed). Returns alive. */
    walk(points: [number, number][], speed = 1, maxMs = 10_000) {
      for (const [x, y] of points) {
        let left = maxMs;
        while (left > 0) {
          const dx = x - sim.me.x, dy = y - sim.me.y, d = Math.hypot(dx, dy);
          if (d < 4) break;
          const full = (content.hikerSpeed * STEP) / 1000;
          const k = Math.min(speed, d / full);
          sim.input = { x: (dx / d) * k, y: (dy / d) * k };
          step();
          left -= STEP;
          if (!sim.me.alive) { sim.input = { x: 0, y: 0 }; return false; }
        }
      }
      sim.input = { x: 0, y: 0 };
      return sim.me.alive;
    },
    at(name: string) {
      const en = content.encounters.find((e) => e.name.startsWith(name));
      if (!en) throw new Error(`no encounter ${name}`);
      for (const s of sims) s.teleport(en.x, en.y);
      step();
    },
  };
  return api;
}

describe('hike encounters can be beaten', () => {
  it('E1 the first tree: rushing in gets you flattened', () => {
    const h = setup();
    h.at('E1');
    expect(h.walk([[0, 330], [200, 380]])).toBe(false);
  });
  it('E1 the first tree: creep up, let it fall, walk over it', () => {
    const h = setup();
    h.at('E1');
    expect(h.walk([[0, 212]], 0.3)).toBe(true);
    expect(h.wait(700)).toBe(true);
    expect(h.walk([[0, 330], [200, 380]])).toBe(true);
  });

  it('E2 the empty fork sprouts a tree under you', () => {
    const h = setup();
    h.at('E2');
    expect(h.walk([[460, 560], [560, 700], [460, 840]])).toBe(false);
  });
  it('E2 the fork with the visible tree is safe (walk round the tree)', () => {
    const h = setup();
    h.at('E2');
    expect(h.walk([[440, 600], [320, 700], [420, 800], [460, 860]])).toBe(true);
    expect(h.sim.me.y).toBeGreaterThan(840);
  });

  it('E3 timed fall: go right after it lands', () => {
    const h = setup();
    h.at('E3');
    expect(h.walk([[460, 900]])).toBe(true);
    h.waitPhase(2400, 1150);
    expect(h.walk([[460, 1180], [260, 1290]])).toBe(true);
  });

  it("E4 don't swing wide: walking right past the tree is fine", () => {
    const h = setup();
    h.at('E4');
    expect(h.walk([[205, 1380], [205, 1590]])).toBe(true);
    expect(h.wait(2000)).toBe(true);
  });
  it("E4 don't swing wide: going round it on the wide side gets you pancaked", () => {
    const h = setup();
    h.at('E4');
    expect(h.walk([[270, 1340], [272, 1520], [200, 1590]])).toBe(false);
    expect(h.sim.me.kind).toBe('pancake');
  });

  it('E5 the swinger: walking straight through gets you whacked', () => {
    const h = setup();
    h.at('E5');
    expect(h.walk([[200, 1900]])).toBe(false);
  });
  it('E5 the swinger: bait it, wait for both swings, then go', () => {
    const h = setup();
    h.at('E5');
    expect(h.walk([[200, 1625], [200, 1590]])).toBe(true);
    expect(h.wait(1100)).toBe(true);
    expect(h.walk([[200, 1900], [200, 2090]])).toBe(true);
    expect(h.sim.reachedRestStop(1)).toBe(true);
  });

  it('E6 the shooter lane: walking straight up gets you hit', () => {
    const h = setup();
    h.at('E6');
    expect(h.walk([[200, 2700], [300, 2780]])).toBe(false);
  });
  it('E6 the shooter lane: hop from boulder to boulder', () => {
    const h = setup();
    h.at('E6');
    const route: [number, number][] = [[157, 2289], [250, 2399], [154, 2509], [245, 2610]];
    for (const p of route) {
      expect(h.walk([p])).toBe(true);
      expect(h.wait(400)).toBe(true);
    }
    // Last rock: peek out to bait a shot, duck back (it hits the rock), then run during the reload.
    expect(h.walk([[215, 2612], [245, 2610]])).toBe(true);
    expect(h.wait(700)).toBe(true);
    expect(h.walk([[205, 2640], [225, 2700], [290, 2770], [330, 2800], [450, 2828], [545, 2852]])).toBe(true);
    expect(h.wait(2500)).toBe(true);
  });

  it('E7 hug the tree: walking right past it is fine', () => {
    const h = setup();
    h.at('E7');
    expect(h.walk([[330, 2805], [450, 2830], [545, 2852]])).toBe(true);
    expect(h.wait(2000)).toBe(true);
  });
  it('E7 hug the tree: giving it a wide berth gets you flattened', () => {
    const h = setup();
    h.at('E7');
    expect(h.walk([[340, 2790], [420, 2775], [500, 2775], [560, 2840]])).toBe(false);
  });

  it('E8 the roller: climbing straight up gets you rolled', () => {
    const h = setup();
    h.at('E8');
    expect(h.walk([[600, 2880], [600, 3200]])).toBe(false);
  });
  it('E8 the roller: start up, step back, let it pass, then climb', () => {
    const h = setup();
    h.at('E8');
    expect(h.walk([[600, 2872], [600, 2915], [600, 2872]])).toBe(true);
    expect(h.wait(1150)).toBe(true);
    expect(h.walk([[600, 3220]])).toBe(true);
  });

  it('E9 the gate is shut until someone stands on the plate', () => {
    const h = setup();
    h.at('E9');
    h.walk([[600, 3600]], 1, 2500);
    expect(h.sim.me.y).toBeLessThan(3540);
  });
  it('E9 the gate: standing on the plate too long gets you slapped', () => {
    const h = setup();
    h.at('E9');
    expect(h.walk([[545, 3410]])).toBe(true);
    expect(h.wait(3800)).toBe(false);
  });
  it('E9 the gate: step on the plate, step off, run through (solo)', () => {
    const h = setup();
    h.at('E9');
    expect(h.walk([[545, 3410]])).toBe(true);
    expect(h.wait(300)).toBe(true);
    expect(h.walk([[600, 3490], [600, 3640], [600, 3690]])).toBe(true);
    expect(h.sim.me.y).toBeGreaterThan(3600);
  });

  it('E10 root patch: follow behind the wave', () => {
    const h = setup();
    h.at('E10');
    expect(h.walk([[600, 3720]])).toBe(true);
    h.waitPhase(2400, 920);
    expect(h.walk([[600, 3855]])).toBe(true);
    h.waitPhase(2400, 1720);
    expect(h.walk([[600, 3985]])).toBe(true);
    h.waitPhase(2400, 120);
    expect(h.walk([[600, 4140]])).toBe(true);
  });
  it('E10 root patch: walking straight through gets you poked', () => {
    const h = setup();
    h.at('E10');
    expect(h.walk([[600, 3720]])).toBe(true);
    h.waitPhase(2400, 0);
    expect(h.walk([[600, 4140]], 0.6)).toBe(false);
  });

  it('E11 the lying sign: its dead end shuts behind you', () => {
    const h = setup();
    h.at('E11');
    expect(h.walk([[600, 4250], [790, 4330], [900, 4465]])).toBe(true);
    h.walk([[790, 4330], [600, 4250]], 1, 3000);
    expect(h.sim.me.x).toBeGreaterThan(780); // still stuck inside
  });

  it('E12 the pistol: walking straight past it gets you shot', () => {
    const h = setup();
    h.at('E12');
    expect(h.walk([[400, 4380], [400, 4700]])).toBe(false);
    expect(h.sim.me.kind).toBe('bang');
  });
  it('E12 the pistol: walking past it near the edge of the path gets you shot too', () => {
    const h = setup();
    h.at('E12');
    expect(h.walk([[438, 4380], [438, 4700]])).toBe(false);
    expect(h.sim.me.kind).toBe('bang');
  });
  it('E12 the pistol: step on the trigger, step back, let it shoot, then pass', () => {
    const h = setup();
    h.at('E12');
    expect(h.walk([[400, 4400], [400, 4362]])).toBe(true);
    expect(h.wait(1000)).toBe(true); // the burst flies past in front of you
    expect(h.walk([[400, 4700]])).toBe(true);
    expect(h.wait(2000)).toBe(true);
  });
  it('E12 the pistol: waiting too long after it shot sets it off again', () => {
    const h = setup();
    h.at('E12');
    expect(h.walk([[400, 4400], [400, 4362]])).toBe(true);
    expect(h.wait(2600)).toBe(true); // it is ready again by now
    expect(h.walk([[400, 4700]])).toBe(false);
    expect(h.sim.me.kind).toBe('bang');
  });
  it('E11 + E12 + fake rest stop: the other way is fine, and the real Rest stop 2 is just past the fake one', () => {
    const h = setup();
    h.at('E11');
    expect(h.walk([[600, 4250], [420, 4358], [402, 4362], [400, 4400], [400, 4362]])).toBe(true);
    expect(h.wait(1000)).toBe(true);
    expect(h.walk([[400, 4720], [400, 4880], [400, 5070]])).toBe(true);
    expect(h.sim.reachedRestStop(2)).toBe(true);
  });
  it('the fake rest stop: its shade tree falls on you', () => {
    const h = setup();
    h.at('Fake rest stop');
    expect(h.walk([[400, 4720], [540, 4760], [615, 4790]])).toBe(false);
    expect(h.sim.me.kind).toBe('restTree');
  });

  it('E13 log bridge: one at a time is fine', () => {
    const h = setup();
    h.at('E13');
    expect(h.walk([[400, 5240], [400, 5480]])).toBe(true);
  });

  it('E14 hug the tree again: straight past is fine', () => {
    const h = setup();
    h.at('E14');
    expect(h.walk([[400, 5530]])).toBe(true);
    expect(h.wait(1500)).toBe(true);
  });
  it('E14 hug the tree again: swinging wide sprouts a tree under you', () => {
    const h = setup();
    h.at('E14');
    expect(h.walk([[360, 5500], [345, 5545], [380, 5600]])).toBe(false);
  });

  it('E15 the cannon: running down the corridor gets you hit by a flying tree', () => {
    const h = setup();
    h.at('E15');
    expect(h.walk([[420, 5600], [1060, 5600]])).toBe(false);
    expect(h.sim.me.kind).toBe('cannon');
  });
  it('E15 the cannon: step in, step back out of its line, let it fly, then go', () => {
    const h = setup();
    h.at('E15');
    expect(h.walk([[530, 5600], [400, 5530]])).toBe(true);
    // Wait until it has flown past.
    const t = h.sim.world.traps.find((x) => x.def.id === 'e15-cannon')!;
    while ((h.sim.trapE(t) ?? 0) < 1600) h.wait(STEP);
    expect(h.sim.me.alive).toBe(true);
    expect(h.walk([[440, 5600], [1060, 5600], [1100, 5700]])).toBe(true);
    expect(h.wait(2000)).toBe(true);
  });

  it('E16 the wanderer: read its loop and slip through the middle', () => {
    const h = setup();
    h.at('E16');
    expect(h.walk([[1100, 5740]])).toBe(true);
    const t = h.sim.world.traps.find((x) => x.def.id === 'e16-walk')!;
    while ((h.sim.trapE(t) ?? 0) < 2200) h.wait(STEP);
    expect(h.walk([[1100, 5900], [1100, 6080]])).toBe(true);
  });

  it('E17 double fall: standing under the first tree gets you squashed', () => {
    const h = setup();
    h.at('E17');
    expect(h.walk([[1100, 6300]])).toBe(true);
    h.waitPhase(2400, 1300); // just after it landed: walk in under it and stay
    expect(h.walk([[1100, 6370]])).toBe(true);
    expect(h.wait(2000)).toBe(false);
    expect(h.sim.me.kind).toBe('squash');
  });
  it('E17 double fall: going straight through right after the first lands gets you at the second', () => {
    const h = setup();
    h.at('E17');
    expect(h.walk([[1100, 6300]])).toBe(true);
    h.waitPhase(2400, 1150);
    expect(h.walk([[1100, 6700]])).toBe(false);
  });
  it('E17 double fall: go after the first lands, wait in the middle, go after the second lands', () => {
    const h = setup();
    h.at('E17');
    expect(h.walk([[1100, 6300]])).toBe(true);
    h.waitPhase(2400, 1150); // the first (lower) tree has just landed
    expect(h.walk([[1100, 6455]])).toBe(true);
    h.waitPhase(2400, 250); // the second (upper) tree has just landed
    expect(h.sim.me.alive).toBe(true);
    expect(h.walk([[1100, 6700]])).toBe(true);
    expect(h.wait(2500)).toBe(true);
  });

  it('E18 twin pistols: walking straight through gets you shot', () => {
    const h = setup();
    h.at('E18');
    expect(h.walk([[1100, 7200]])).toBe(false);
  });
  it('E18 twin pistols: bait one, pass it, wait in the gap, bait the next', () => {
    const h = setup();
    h.at('E18');
    expect(h.walk([[1100, 6745], [1100, 6705]])).toBe(true);
    expect(h.wait(1000)).toBe(true);
    expect(h.walk([[1100, 6925]])).toBe(true); // the safe gap between the two
    expect(h.wait(1500)).toBe(true);
    expect(h.walk([[1100, 7000], [1100, 6975]])).toBe(true); // step on, step just back off
    expect(h.wait(800)).toBe(true);
    expect(h.walk([[1100, 7205]])).toBe(true);
    expect(h.wait(2500)).toBe(true);
  });

  it('E19 the fake flag slaps you', () => {
    const h = setup();
    h.at('E19');
    expect(h.walk([[1100, 7260], [1100, 7450]])).toBe(false);
  });
  it('E19 the real flag is up the little side path', () => {
    const h = setup();
    h.at('E19');
    expect(h.walk([[1100, 7260], [1260, 7300], [1300, 7480], [1300, 7550]])).toBe(true);
    expect(h.sim.me.top).toBe(true);
  });
});

describe('hike co-op traps', () => {
  it('the log bridge rolls with two hikers on it', () => {
    const h = setup(2);
    h.at('E13');
    const [a, b] = h.sims;
    // Both walk onto the bridge together.
    for (let k = 0; k < 150 && a.me.alive && b.me.alive; k++) {
      a.input = { x: (400 - a.me.x) / 30, y: 0.6 };
      b.input = { x: (400 - b.me.x) / 30, y: 0.6 };
      h.step();
    }
    expect(a.me.alive && b.me.alive).toBe(false);
  });

  it('re-arming traps write a new cycle key each go, about rearmMs after the move ends', () => {
    const h = setup();
    h.at('E5');
    h.walk([[200, 1625], [200, 1590]]);
    const t = h.sim.world.traps.find((x) => x.def.id === 'e5-swing')!;
    expect(t.rearm).toBe(250 + 2 * 450 + 400 + content.rearmMs);
    h.wait(t.rearm + 50); // just past one go + rearmMs: ready again
    h.walk([[200, 1625], [200, 1590]]);
    const keys = Object.keys(h.sim.team.shared).filter((k) => k.includes('e5-swing')).sort();
    expect(keys).toEqual(['t-1-e5-swing-0', 't-1-e5-swing-1']);
    const gap = (h.sim.team.shared[keys[1]] as number) - (h.sim.team.shared[keys[0]] as number);
    expect(gap).toBeLessThan(t.rearm + 600); // (+ the walk back in)
  });

  it('a teammate gets their own go of the slammer right after it stands back up', () => {
    const h = setup(2);
    h.at('E1');
    const [a, b] = h.sims;
    const t = a.world.traps.find((x) => x.def.id === 'e1-slam')!;
    // A sets it off and steps back; B waits; once it is ready again B walks in and sets it off again.
    for (let k = 0; k < 20; k++) { a.input = { x: 0, y: 1 }; b.input = { x: 0, y: 0 }; h.step(); }
    while (a.me.y < 205) { a.input = { x: 0, y: 1 }; h.step(); }
    a.input = { x: 0, y: -1 };
    for (let k = 0; k < 30; k++) h.step();
    a.input = { x: 0, y: 0 };
    for (let k = 0; k < (t.rearm + 100) / STEP; k++) h.step();
    while (b.me.y < 205 && b.me.alive) { b.input = { x: 0, y: 1 }; h.step(); }
    b.input = { x: 0, y: 0 };
    for (let k = 0; k < 10; k++) h.step();
    const keys = Object.keys(a.team.shared).filter((k) => k.includes('e1-slam')).sort();
    expect(keys).toEqual(['t-1-e1-slam-0', 't-1-e1-slam-1']);
  });

  it('the pistol re-arms like the other re-arming trees (a new cycle key each go)', () => {
    const h = setup();
    h.at('E12');
    const t = h.sim.world.traps.find((x) => x.def.id === 'e12-pistol')!;
    // first shot + burst + flight of the last bullet + slide back in, then rearmMs.
    expect(t.rearm).toBeCloseTo(300 + 600 + (150 / 900) * 1000 + 250 + content.rearmMs);
    h.walk([[400, 4400], [400, 4362]]);
    h.wait(t.rearm + 50);
    h.walk([[400, 4400], [400, 4362]]);
    const keys = Object.keys(h.sim.team.shared).filter((k) => k.includes('e12-pistol')).sort();
    expect(keys).toEqual(['t-1-e12-pistol-0', 't-1-e12-pistol-1']);
    expect(h.sim.me.alive).toBe(true);
  });
});

describe('hike respawns and checkpoints (everyone on their own)', () => {
  it('a death never ends anything: you come back at the start after respawnMs, again and again', () => {
    const h = setup();
    for (let k = 0; k < 25; k++) {
      h.sim.killMe('squash');
      expect(h.sim.me.alive).toBe(false);
      h.wait(content.respawnMs + 100);
      expect(h.sim.me.alive).toBe(true);
      expect(h.sim.phase).toBe('play');
    }
    expect(h.sim.v).toBe(25);
    expect(h.sim.deaths()).toBe(25);
    expect(h.sim.me.y).toBeLessThan(200); // back at the trailhead
  });

  it('each hiker has their own checkpoint; a death moves nobody else', () => {
    const h = setup(2);
    const [a, b] = h.sims;
    // A walks past the first checkpoint flag (before E4); B stays at the start.
    a.teleport(250, 1300);
    h.step();
    expect(a.checkpoint).toBe(1);
    expect(b.checkpoint).toBe(0);
    a.teleport(205, 1500);
    h.wait(300);
    const bAt = { x: b.me.x, y: b.me.y };
    a.killMe('squash');
    h.wait(content.respawnMs + 100);
    expect(a.me.alive).toBe(true);
    expect(Math.hypot(a.me.x - 250, a.me.y - 1300)).toBeLessThan(40); // back at A's own flag
    expect(b.me.x).toBeCloseTo(bAt.x);
    expect(b.me.y).toBeCloseTo(bAt.y); // B did not move
    b.killMe('squash');
    h.wait(content.respawnMs + 100);
    expect(b.me.y).toBeLessThan(200); // B goes back to the start (B's own checkpoint)
  });

  it('checkpoints only go forwards, and the rest stops count too', () => {
    const h = setup();
    h.sim.teleport(200, 2080); // rest stop 1
    h.step();
    const k = h.sim.checkpoint;
    expect(h.sim.reachedRestStop(1)).toBe(true);
    h.sim.teleport(250, 1300); // an earlier flag
    h.step();
    expect(h.sim.checkpoint).toBe(k);
  });

  it('a once trap (the E2 sprouter) is back to new onceResetMs after it went off, for the next hiker', () => {
    const h = setup();
    h.at('E2');
    expect(h.walk([[460, 560], [560, 700], [460, 840]])).toBe(false);
    const t = h.sim.world.traps.find((x) => x.def.id === 'e2-sprout')!;
    expect(h.sim.trapE(t)).not.toBeNull();
    h.wait(content.onceResetMs + 100);
    expect(h.sim.trapE(t)).toBeNull(); // the sprouted tree is gone again
    h.at('E2');
    expect(h.walk([[460, 560], [560, 700], [460, 840]])).toBe(false); // and it gets you again
    const keys = Object.keys(h.sim.team.shared).filter((k) => k.includes('e2-sprout')).sort();
    expect(keys).toEqual(['t-1-e2-sprout-0', 't-1-e2-sprout-1']);
  });
});

describe('hike end and score (no timer)', () => {
  const route: [number, number][] = [[1100, 7260], [1260, 7300], [1300, 7480], [1300, 7550]];
  const summit = (h: ReturnType<typeof setup>) => {
    h.at('E19');
    expect(h.walk(route)).toBe(true);
    h.wait(200);
  };

  it('the whole team at the top with no deaths = 100, and the round ends by itself', () => {
    const h = setup();
    summit(h);
    expect(h.sim.phase).toBe('finished');
    expect(h.sim.result?.score).toBe(100);
  });

  it('deaths cost only a little (generous), and time spent costs nothing', () => {
    const h = setup();
    for (let k = 0; k < content.score.freeDeaths; k++) { h.sim.killMe('squash'); h.wait(content.respawnMs + 50); }
    h.wait(60_000); // standing around costs nothing
    summit(h);
    expect(h.sim.result!.score).toBe(100); // up to freeDeaths per hiker is free
    const h2 = setup();
    for (let k = 0; k < 40; k++) { h2.sim.killMe('squash'); h2.wait(content.respawnMs + 50); }
    summit(h2);
    expect(h2.sim.result!.score).toBeLessThan(100);
    expect(h2.sim.result!.score).toBeGreaterThan(85);
    expect(h2.sim.result!.detail).toContain('40 deaths');
  });

  it('time up (host End now) gives a partial score from how far up the team got', () => {
    const h = setup();
    h.sim.teleport(200, 2080); // rest stop 1
    h.wait(500);
    const r = h.sim.finish();
    expect(r.score).toBeGreaterThan(10);
    expect(r.score).toBeLessThan(50);
  });

  it('two hikers: the round waits until the second one is up too, the first one spectates', () => {
    const h = setup(2);
    const [a, b] = h.sims;
    h.at('E19');
    expect(h.walk(route)).toBe(true); // only the first sim walks
    h.wait(1000);
    expect(a.me.top).toBe(true);
    expect(b.me.top).toBe(false);
    expect(a.phase).toBe('play');
    // B dies a few times (no team restart, A stays at the top), then walks up.
    b.killMe('squash');
    h.wait(content.respawnMs + 100);
    expect(a.me.top).toBe(true);
    b.teleport(1100, 7205);
    for (const [x, y] of route) {
      while (Math.hypot(x - b.me.x, y - b.me.y) > 4 && b.phase === 'play') {
        const dx = x - b.me.x, dy = y - b.me.y, d = Math.hypot(dx, dy);
        b.input = { x: dx / d, y: dy / d };
        h.step();
      }
    }
    b.input = { x: 0, y: 0 };
    h.wait(1000);
    expect(a.phase).toBe('finished');
    expect(b.phase).toBe('finished');
    expect(a.result?.score).toBe(100); // 1 death for 2 hikers is well under freeDeaths
  });

  it('a teammate who went offline is not waited for', () => {
    const h = setup(2);
    const [a] = h.sims;
    h.sims.splice(1, 1); // the second phone stops sending
    summit(h);
    h.wait(content.staleMs + 500);
    expect(a.phase).toBe('finished');
  });
});
