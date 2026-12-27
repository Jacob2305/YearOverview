import { describe, expect, it } from 'vitest';
import { content } from '../content';
import { applyAction, checkDone, createPC, crowdSize, defaultRules, glowReq, kazooMs, makeCrowd, normalize, present, reqs, settle, stillComing, type Rules } from './pc';
import { finalResult, hostNote, scoreOf } from './scoring';
import type { Move, PC } from './types';

const SEED = 'test-seed';
const fresh = (teamSize = 4) => createPC({ seed: SEED, teamSize });

/** Apply moves in order at the given time; every move must succeed. */
function act(s: PC, now: number, ...moves: Move[]): PC {
  for (const m of moves) {
    const r = applyAction(s, { ...m, by: 'amy' }, now);
    expect(r.ok, `${m.type} at ${now}`).toBe(true);
    s = r.state;
  }
  return s;
}
const tryAct = (s: PC, now: number, m: Move, by = 'amy') => applyAction(s, { ...m, by }, now);

const toMeeting: Move[] = [{ type: 'loc', loc: 'browser' }, { type: 'page', page: 'join' }, { type: 'join' }];
const settings: Move[] = [{ type: 'setting', key: 'muteOnEntry', on: true }, { type: 'setting', key: 'canStartVideo', on: false }];
const avOn: Move[] = [{ type: 'mic', on: true }, { type: 'cam', on: true }];

/** Mute and stop everyone who is loud. */
function shush(s: PC, now: number): PC {
  for (const p of present(s)) {
    if (p.mic) s = act(s, now, { type: 'pMute', id: p.id });
    if (p.cam) s = act(s, now, { type: 'pStop', id: p.id });
  }
  return s;
}

/** Keep shushing every second until done (or the time limit). */
function playOut(s: PC, from: number, until = 180_000): PC {
  for (let t = from; t <= until && s.fin < 0; t += 1000) {
    s = settle(s, t);
    if (s.fin >= 0) break;
    s = shush(s, t);
  }
  return s;
}

describe('crowd', () => {
  it('scales with team size and is the same for every team', () => {
    expect([1, 2, 3, 4, 5, 6, 9].map((n) => crowdSize(content, n))).toEqual([8, 8, 9, 10, 12, 14, 14]);
    expect(makeCrowd(content, SEED, 10)).toEqual(makeCrowd(content, SEED, 10));
    expect(makeCrowd(content, 'other', 10)).not.toEqual(makeCrowd(content, SEED, 10));
    const names = makeCrowd(content, SEED, 14).map((p) => p.name);
    expect(new Set(names).size).toBe(14);
  });

  it('arrives in waves over time', () => {
    const s = fresh();
    expect(present(settle(s, 1000))).toHaveLength(0);
    const early = present(settle(s, 15_000)).length;
    const later = present(settle(s, 70_000)).length;
    expect(early).toBeGreaterThan(0);
    expect(later).toBeGreaterThan(early);
    expect(present(settle(s, 179_000))).toHaveLength(10); // the troll waits for our mic and camera
  });
});

describe('the full path', () => {
  it('desktop → browser → join → mic/cam → settings → shush → AV IS DONE', () => {
    let s = fresh();
    s = act(s, 2000, ...toMeeting);
    expect(reqs(s).joined).toBe(true);
    expect(s.mic || s.cam).toBe(false); // starts dark and muted
    s = act(s, 4000, ...settings, ...avOn);
    expect(s.rushAt).toBe(4000);
    s = playOut(s, 4000);
    expect(s.fin).toBeGreaterThan(0);
    expect(s.fin).toBeLessThan(20_000); // the rush brought everyone within 5 s, plus the troll and its return
    expect(scoreOf(content, s, content.playMs)).toBe(100);
    const r = finalResult(content, s, { playMs: content.playMs, now: s.fin, names: { amy: 'Amy' } });
    expect(r.stats).toMatchObject({ done: 1, reqs: 6 });
    expect(r.detail).toMatch(/AV done in 0:1\d/);
    expect(hostNote(s, 0)).toMatch(/^(✅){6} done in/);
  });

  it('the finish time is saved once and never changes', () => {
    let s = act(fresh(), 1000, ...toMeeting, ...settings, ...avOn);
    s = playOut(s, 1000);
    const fin = s.fin;
    expect(fin).toBeGreaterThan(0);
    expect(settle(s, 170_000).fin).toBe(fin);
    expect(tryAct(s, 171_000, { type: 'mic', on: false }).ok).toBe(false);
    expect(tryAct(s, 171_000, { type: 'mic', on: false }).state.fin).toBe(fin);
  });
});

describe('the bait', () => {
  it('Youth Group is empty, leaving takes 3 s, then back to the browser', () => {
    let s = act(fresh(), 1000, { type: 'loc', loc: 'browser' }, { type: 'bait' });
    expect(s.loc).toBe('browser'); // first the join page, same as the real one
    expect(s.page).toBe('baitJoin');
    expect(s.baitCount).toBe(0);
    s = act(s, 1000, { type: 'join' });
    expect(s.loc).toBe('bait');
    expect(s.baitCount).toBe(1);
    expect(tryAct(s, 1500, { type: 'mic', on: true }).ok).toBe(false); // no meeting controls here
    s = act(s, 2000, { type: 'leaveBait' });
    expect(tryAct(s, 2500, { type: 'leaveBait' }).ok).toBe(false); // already leaving
    expect(settle(s, 4900).loc).toBe('bait');
    s = settle(s, 5000);
    expect(s.loc).toBe('browser');
    s = act(s, 6000, { type: 'page', page: 'join' }, { type: 'join' });
    expect(s.loc).toBe('meeting');
    const r = finalResult(content, s, { playMs: content.playMs, now: 6000, names: {} });
    expect(r.awards?.some((a) => a.includes('Youth Group'))).toBe(true);
  });
});

describe('the bait room ticks nothing', () => {
  it('no box can be completed while in the Youth Group meeting', () => {
    let s = act(fresh(), 1000, { type: 'loc', loc: 'browser' }, { type: 'bait' }, { type: 'join' });
    const moves: Move[] = [
      { type: 'mic', on: true }, { type: 'cam', on: true },
      { type: 'setting', key: 'muteOnEntry', on: true }, { type: 'setting', key: 'canStartVideo', on: false },
      { type: 'leave' }, { type: 'join' }, { type: 'page', page: 'join' },
    ];
    for (const m of moves) expect(tryAct(s, 2000, m).ok, m.type).toBe(false);
    s = settle(s, 60_000); // just sitting there
    expect(s.loc).toBe('bait');
    expect(reqs(s)).toEqual({ joined: false, mic: false, cam: false, muteOnEntry: false, noVideo: false, quiet: false });
    expect(s.avOnAt).toBe(-1); // the troll never comes
    expect(Object.values(s.revealed).some((v) => v >= 0)).toBe(true); // hints still show
    expect(s.revealed.joined).toBeGreaterThanOrEqual(0); // ... starting with "Are we in the Lord's Table meeting?"
  });
});

describe('orders', () => {
  it('works with the steps in different orders', () => {
    const orders: Move[][] = [
      [...settings, ...avOn],
      [...avOn, ...settings],
      [{ type: 'cam', on: true }, settings[1], { type: 'mic', on: true }, settings[0]],
    ];
    for (const order of orders) {
      let s = act(fresh(), 1000, ...toMeeting);
      for (const [i, m] of order.entries()) s = act(s, 2000 + i * 3000, m);
      s = playOut(s, 12_000);
      expect(s.fin, JSON.stringify(order.map((m) => m.type))).toBeGreaterThan(0);
    }
  });

  it('shushing first and fixing settings late still finishes', () => {
    let s = act(fresh(), 1000, ...toMeeting, ...avOn);
    s = playOut(s, 1000, 60_000); // chasing people, settings never fixed: cannot finish
    expect(s.fin).toBe(-1);
    s = act(s, 61_000, ...settings);
    s = playOut(s, 61_000);
    expect(s.fin).toBeGreaterThan(61_000);
  });
});

describe('two people tapping at once', () => {
  it('setting a value twice changes nothing the second time', () => {
    let s = act(fresh(), 1000, ...toMeeting);
    const a = tryAct(s, 2000, { type: 'mic', on: true }, 'amy');
    expect(a.ok).toBe(true);
    // Bob's tap lands on Amy's result (a transaction re-runs on the new value).
    const b = tryAct(a.state, 2000, { type: 'mic', on: true }, 'bob');
    expect(b.ok).toBe(false);
    expect(b.state.mic).toBe(true); // not flipped back off
    s = a.state;
    s = settle(s, 20_000);
    const loud = present(s).find((p) => p.mic)!;
    const m1 = tryAct(s, 20_000, { type: 'pMute', id: loud.id }, 'amy');
    const m2 = tryAct(m1.state, 20_000, { type: 'pMute', id: loud.id }, 'bob');
    expect(m1.ok).toBe(true);
    expect(m2.ok).toBe(false);
    expect(m1.state.muteCount).toBe(1);
  });
});

describe('arrivals and the settings', () => {
  it('people who arrive before the fix may be noisy; after the fix they come in quiet', () => {
    const s0 = act(fresh(6), 1000, ...toMeeting);
    const before = present(settle(s0, 40_000));
    expect(before.some((p) => p.mic)).toBe(true);
    expect(before.some((p) => p.cam)).toBe(true);

    const fixed = act(s0, 2000, ...settings);
    const after = present(settle(fixed, 179_000)).filter((p) => !p.troll);
    expect(after.length).toBeGreaterThan(5);
    expect(after.every((p) => !p.mic && !p.cam)).toBe(true);
  });

  it('each setting only does its own job', () => {
    const s0 = act(fresh(6), 1000, ...toMeeting);
    const onlyMute = present(settle(act(s0, 2000, settings[0]), 179_000));
    expect(onlyMute.every((p) => !p.mic)).toBe(true);
    expect(onlyMute.some((p) => p.cam)).toBe(true);
    const onlyVideo = present(settle(act(s0, 2000, settings[1]), 179_000));
    expect(onlyVideo.every((p) => !p.cam)).toBe(true);
    expect(onlyVideo.some((p) => p.mic)).toBe(true);
  });

  it('a stopped camera turns itself back on once while video is allowed', () => {
    let s = act(fresh(6), 1000, ...toMeeting);
    s = settle(s, 100_000);
    const p = present(s).find((x) => x.cam && x.relights)!;
    expect(p).toBeTruthy();
    s = act(s, 100_000, { type: 'pStop', id: p.id });
    expect(settle(s, 105_900).people[p.id].cam).toBe(false);
    s = settle(s, 106_000);
    expect(s.people[p.id].cam).toBe(true);
    expect(s.relightCount).toBe(1);
    s = act(s, 107_000, { type: 'pStop', id: p.id });
    expect(settle(s, 120_000).people[p.id].cam).toBe(false); // only once
  });

  it('turning video off in time stops the camera coming back', () => {
    let s = act(fresh(6), 1000, ...toMeeting);
    s = settle(s, 100_000);
    const p = present(s).find((x) => x.cam && x.relights)!;
    s = act(s, 100_000, { type: 'pStop', id: p.id });
    s = act(s, 103_000, settings[1]);
    expect(settle(s, 120_000).people[p.id].cam).toBe(false);
  });
});

describe('the troll', () => {
  const trollOf = (s: PC, id = 't1') => s.people[id];

  it('arrives a few seconds after our mic and camera are on, blasting even with the settings fixed', () => {
    let s = act(fresh(), 1000, ...toMeeting, ...settings);
    expect(trollOf(s)).toBeUndefined();
    s = act(s, 2000, { type: 'mic', on: true }, { type: 'cam', on: true });
    expect(trollOf(s).st).toBe('out');
    s = settle(s, 2000 + content.troll.afterAvOnMs);
    expect(trollOf(s)).toMatchObject({ st: 'in', mic: true, cam: true });
    expect(reqs(s).quiet).toBe(false);
  });

  it('shut down with the settings fixed: leaves and returns silent and defeated', () => {
    let s = act(fresh(), 1000, ...toMeeting, ...settings, ...avOn);
    s = settle(s, 6000);
    const came = s.people.t1.at; // the rush may bring it a bit early
    expect(came).toBeLessThanOrEqual(1000 + content.troll.afterAvOnMs);
    s = act(s, 10_000, { type: 'pMute', id: 't1' }, { type: 'pStop', id: 't1' });
    expect(kazooMs(s, 10_000)).toBe(10_000 - came);
    expect(settle(s, 10_000 + content.troll.leaveMs).people.t1.st).toBe('left');
    s = settle(s, 10_000 + content.troll.returnMs);
    expect(s.people.t2).toMatchObject({ st: 'in', mic: false, cam: false });
  });

  it('shut down without the settings fixed: it all happens again', () => {
    let s = act(fresh(), 1000, ...toMeeting, ...avOn);
    s = settle(s, 6000);
    s = act(s, 6000, { type: 'pMute', id: 't1' }, { type: 'pStop', id: 't1' });
    s = settle(s, 6000 + content.troll.returnMs);
    expect(s.people.t2).toMatchObject({ st: 'in', mic: true, cam: true });
  });

  it('never comes back when trollReturns is off', () => {
    const rules: Rules = { ...defaultRules, trollReturns: false };
    let s = applyAction(fresh(), { type: 'devFix', by: 'dev' }, 1000, rules).state;
    s = settle(s, 30_000, rules);
    expect(s.people.t2).toBeUndefined();
    expect(s.fin).toBeGreaterThan(0);
  });

  it('only counts as one leaving once both mic and video are off', () => {
    let s = act(fresh(), 1000, ...toMeeting, ...avOn);
    s = settle(s, 6000);
    s = act(s, 6000, { type: 'pMute', id: 't1' });
    expect(settle(s, 20_000).people.t1.st).toBe('in');
  });
});

describe('the 3 second check', () => {
  it('a requirement becoming untrue during the hold resets it', () => {
    // devFix at 1 s: everything set, the troll is shut down, its quiet return arrives at 6 s.
    let s = applyAction(fresh(), { type: 'devFix', by: 'dev' }, 1000).state;
    s = settle(s, 7000);
    expect(s.doneSince).toBe(1000 + content.troll.returnMs);
    s = act(s, 7500, { type: 'mic', on: false });
    expect(s.doneSince).toBe(-1);
    expect(settle(s, 10_000).fin).toBe(-1);
    s = act(s, 10_000, { type: 'mic', on: true });
    expect(s.doneSince).toBe(10_000);
    expect(settle(s, 12_999).fin).toBe(-1);
    expect(settle(s, 13_000).fin).toBe(13_000);
  });

  it('a teammate undoing a setting or unmuting nobody during the hold resets it', () => {
    let s = applyAction(fresh(), { type: 'devFix', by: 'dev' }, 1000).state;
    s = settle(s, 7000);
    expect(s.doneSince).toBeGreaterThan(0);
    s = act(s, 7500, { type: 'setting', key: 'canStartVideo', on: true });
    expect(s.doneSince).toBe(-1);
    s = act(s, 8000, { type: 'setting', key: 'canStartVideo', on: false });
    expect(s.doneSince).toBe(8000);
    expect(settle(s, 11_000).fin).toBe(11_000);
  });
});

describe('waiting for everyone', () => {
  it('cannot finish before everyone has arrived', () => {
    // Settings fixed, but our camera stays off: no rush and no troll yet.
    let s = act(fresh(), 1000, ...toMeeting, ...settings, { type: 'mic', on: true });
    s = playOut(s, 1000, 50_000);
    expect(stillComing(s)).toBeGreaterThan(0);
    expect(checkDone(s)).toBe(false);
    s = act(s, 50_000, { type: 'cam', on: true });
    expect(s.rushAt).toBe(50_000);
    expect(checkDone(s)).toBe(false);
    // Everyone left arrives within rushMs (the troll's return comes a bit later).
    const rushed = settle(s, 50_000 + content.rushMs);
    expect(Object.values(rushed.people).filter((p) => p.st === 'out' && p.id !== 't2')).toHaveLength(0);
    s = playOut(s, 50_000);
    expect(s.fin).toBeGreaterThan(50_000);
  });
});

describe('leaving and rejoining', () => {
  it('Leave turns our mic and camera off and goes back to the join page; settings stay', () => {
    let s = act(fresh(), 1000, ...toMeeting, ...settings, ...avOn);
    s = act(s, 3000, { type: 'leave' });
    expect(s).toMatchObject({ loc: 'browser', page: 'join', mic: false, cam: false, muteOnEntry: true, canStartVideo: false });
    expect(reqs(s).joined).toBe(false);
    s = act(s, 4000, { type: 'join' }, ...avOn);
    expect(Object.keys(s.people).filter((k) => k.startsWith('t'))).toEqual(['t1']); // the troll is not sent twice
    s = playOut(s, 4000);
    expect(s.fin).toBeGreaterThan(0);
  });
});

describe('time and pausing', () => {
  it('running out of time scores 8 per true box', () => {
    let s = act(fresh(), 1000, ...toMeeting, { type: 'mic', on: true }, settings[0]);
    s = settle(s, 180_000);
    expect(s.fin).toBe(-1);
    const r = finalResult(content, s, { playMs: 180_000, now: 180_000, names: {} });
    expect(r.score).toBe(24); // joined, mic, mute on entry
    expect(r.stats).toMatchObject({ done: 0, reqs: 3 });
  });

  it('pausing = the clock stands still, so nothing happens', () => {
    // The game clock (roundElapsedMs) stops while paused; same now = same state.
    const s = settle(fresh(), 10_000);
    expect(settle(s, 10_000)).toEqual(s);
    expect(settle(s, 9_000)).toEqual(s); // never backwards
  });

  it('speed bonus shrinks with time', () => {
    const base = fresh();
    expect(scoreOf(content, { ...base, fin: 30_000 }, 180_000)).toBe(100);
    expect(scoreOf(content, { ...base, fin: 115_000 }, 180_000)).toBe(80);
    expect(scoreOf(content, { ...base, fin: 179_000 }, 180_000)).toBe(60);
  });
});

describe('no timer (untimed, the normal game)', () => {
  it('finished = 100, however long it took', () => {
    const base = fresh();
    expect(scoreOf(content, { ...base, fin: 30_000 }, 180_000, true)).toBe(100);
    expect(scoreOf(content, { ...base, fin: 900_000 }, 1_185_000, true)).toBe(100);
    const r = finalResult(content, { ...base, fin: 600_000 }, { playMs: 1_185_000, now: 600_000, names: {}, untimed: true });
    expect(r.score).toBe(100);
    expect(r.detail).toBe('AV done in 10:00');
  });

  it('host "End now" before the end: 8 per true box', () => {
    let s = act(fresh(), 1000, ...toMeeting, { type: 'mic', on: true }, settings[0]);
    s = settle(s, 400_000);
    expect(s.fin).toBe(-1);
    const r = finalResult(content, s, { playMs: 1_185_000, now: 400_000, names: {}, untimed: true });
    expect(r.score).toBe(24);
  });

  it('host note shows the time so far, not a countdown', () => {
    expect(hostNote(fresh(), null, 125_000)).toBe('⬜⬜⬜⬜⬜⬜ · 2:05 in');
  });
});

describe('hints', () => {
  it('reveals the next box after 35 s without progress, then glows 25 s later', () => {
    let s = settle(fresh(), 34_000);
    expect(Object.values(s.revealed).every((t) => t < 0)).toBe(true);
    s = settle(s, 35_000);
    expect(s.revealed.joined).toBe(35_000);
    expect(glowReq(s, 59_000)).toBe(null);
    expect(glowReq(s, 60_000)).toBe('joined');
    s = act(s, 61_000, ...toMeeting); // progress
    expect(glowReq(s, 61_000)).toBe(null);
    expect(settle(s, 95_000).revealed.mic).toBe(-1);
    expect(settle(s, 96_000).revealed.mic).toBe(96_000);
  });
});

describe('storage', () => {
  it('survives Firebase dropping empty objects', () => {
    const s = fresh();
    const stored = JSON.parse(JSON.stringify({ ...s, taps: undefined, people: undefined }));
    const n = normalize(stored);
    expect(n.taps).toEqual({});
    expect(n.people).toEqual({});
    expect(normalize(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });

  it('never stores undefined or null', () => {
    let s = act(fresh(), 1000, ...toMeeting, ...settings, ...avOn);
    s = playOut(s, 1000);
    const text = JSON.stringify(s);
    expect(text).not.toContain('null');
    expect(finalResult(content, s, { playMs: 180_000, now: s.fin, names: { amy: 'Amy' } }).awards!.every((a) => a.length <= 60)).toBe(true);
  });
});
