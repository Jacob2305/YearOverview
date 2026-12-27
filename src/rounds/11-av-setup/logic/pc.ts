// The rules of the pretend computer, as pure functions:
//   createPC(...)              a fresh computer with this round's crowd
//   settle(state, now)         let time pass: arrivals, cameras turning back on, the troll, hints, the 3 s hold
//   applyAction(state, a, now) one tap (settles first). ok=false = nothing changed
//   checkDone(state)           all six true AND everyone has arrived
// `now` is play time in ms (0 = the computer turned on). Same state + same
// now = same result on every phone.
import { content as defaultContent, REQ_IDS, type AvContent, type ReqId } from '../content';
import { makeRng } from '../../../ui/rng';
import type { Action, ActResult, PC, Person } from './types';

/** The numbers the rules need (from content.ts; tests may change them). */
export type Rules = Pick<AvContent,
  'doneHoldMs' | 'baitLeaveMs' | 'relightMs' | 'rushMs' | 'troll' | 'trollReturns' | 'hintEveryMs' | 'glowAfterMs'>;
export const defaultRules: Rules = defaultContent;

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));

// ---------------------------------------------------------------------------
// Making one

/** Crowd size for a team size (solo = 8). */
export function crowdSize(c: Pick<AvContent, 'crowdBySize' | 'crowdMax'>, teamSize: number): number {
  if (teamSize <= 1) return c.crowdBySize[1] ?? 8;
  return c.crowdBySize[teamSize] ?? c.crowdMax;
}

/** The crowd for this round: the same for every team of the same size. */
export function makeCrowd(c: AvContent, seed: string, size: number): Person[] {
  const rng = makeRng(`${seed}:crowd`);
  const names = rng.shuffle(c.names);
  const W = c.waves.length;
  return Array.from({ length: size }, (_, i) => {
    const wave = Math.min(W - 1, Math.floor((i * W) / size));
    const p = newPerson(`p${i}`, names[i % names.length], c.waves[wave] + rng.int(0, c.waveSpreadMs));
    p.wantNoise = i === 0 || rng.next() < c.noisyChance; // the first one is always noisy
    p.wantCam = i === 0 || rng.next() < c.camOnChance;
    p.relights = rng.next() < c.relightChance;
    p.noise = c.noises[i % c.noises.length];
    p.scene = rng.pick(c.scenes);
    return p;
  });
}

function newPerson(id: string, name: string, at: number): Person {
  return {
    id, name, at, st: 'out', order: -1, wantNoise: false, wantCam: false, relights: false,
    noise: 'blender', scene: 'ceiling', mic: false, cam: false, relightAt: -1, relit: false,
    troll: 0, loudAt: -1, leaveAt: -1,
  };
}

export function createPC(o: { content?: AvContent; seed: string; teamSize: number }): PC {
  const c = o.content ?? defaultContent;
  const size = crowdSize(c, o.teamSize);
  const people: Record<string, Person> = {};
  for (const p of makeCrowd(c, o.seed, size)) people[p.id] = p;
  return {
    rev: 1, t: 0, size, loc: 'desktop', page: 'blank', baitLeaveAt: -1, baitCount: 0,
    mic: false, cam: false, muteOnEntry: false, canStartVideo: true,
    avOnAt: -1, rushAt: -1, people, nextOrder: 0, doneSince: -1, fin: -1,
    best: 0, hintAt: c.hintEveryMs,
    revealed: Object.fromEntries(REQ_IDS.map((r) => [r, -1])) as Record<ReqId, number>,
    kazooMs: 0, taps: {}, muteCount: 0, relightCount: 0,
  };
}

/** Fill in what Firebase dropped (empty objects) and fix old/odd copies. */
export function normalize(raw: unknown): PC {
  const r = (raw ?? {}) as Partial<PC>;
  const base = createPC({ seed: 'x', teamSize: 1 });
  const s: PC = { ...base, ...r, people: {}, taps: { ...(r.taps ?? {}) }, revealed: { ...base.revealed, ...(r.revealed ?? {}) } };
  for (const [id, p] of Object.entries(r.people ?? {})) s.people[id] = { ...newPerson(id, '?', 0), ...p };
  return s;
}

// ---------------------------------------------------------------------------
// Reading it

export const present = (s: PC) => Object.values(s.people).filter((p) => p.st === 'in');
export const isLoud = (p: Person) => p.mic || p.cam;
const waiting = (s: PC) => Object.values(s.people).filter((p) => p.st === 'out');

/** Which of the six are true right now. */
export function reqs(s: PC): Record<ReqId, boolean> {
  const joined = s.loc === 'meeting';
  const here = present(s);
  return {
    joined,
    mic: joined && s.mic,
    cam: joined && s.cam,
    muteOnEntry: s.muteOnEntry,
    noVideo: !s.canStartVideo,
    quiet: here.length > 0 && here.every((p) => !isLoud(p)),
  };
}
export const reqCount = (s: PC) => Object.values(reqs(s)).filter(Boolean).length;
const firstFive = (r: Record<ReqId, boolean>) => r.joined && r.mic && r.cam && r.muteOnEntry && r.noVideo;

/** Everyone (troll included) has arrived. */
export const allArrived = (s: PC) => s.avOnAt >= 0 && waiting(s).length === 0;
/** How many are still to come (the troll counts once our mic and camera are on). */
export const stillComing = (s: PC) => waiting(s).length + (s.avOnAt < 0 ? 1 : 0);

/** All six true and nobody still to come. */
export function checkDone(s: PC): boolean {
  return Object.values(reqs(s)).every(Boolean) && allArrived(s);
}

/** The box whose control should glow now (hint level 2), or null. */
export function glowReq(s: PC, now: number, rules: Rules = defaultRules): ReqId | null {
  const r = reqs(s);
  for (const id of REQ_IDS) {
    if (r[id]) continue;
    const at = s.revealed[id];
    return at >= 0 && now - at >= rules.glowAfterMs ? id : null; // only the first unfinished box
  }
  return null;
}

/** Troll noise so far (for "Longest kazoo"). */
export function kazooMs(s: PC, now: number): number {
  let ms = s.kazooMs;
  for (const p of Object.values(s.people)) if (p.troll && p.loudAt >= 0 && p.st === 'in') ms += Math.max(0, now - p.loudAt);
  return ms;
}

// ---------------------------------------------------------------------------
// Time passing

/** Let time pass up to `now`, one event at a time in order. Pure. */
export function settle(state: PC, now: number, rules: Rules = defaultRules): PC {
  const s = clone(state);
  if (s.fin >= 0 || now <= s.t) return s;
  for (let guard = 0; guard < 1000; guard++) {
    const e = nextEvent(s, now, rules);
    if (!e) break;
    s.t = Math.max(s.t, e.at);
    e.run();
    recheck(s, s.t, rules);
    if (s.fin >= 0) return s;
  }
  s.t = now;
  return s;
}

/** The earliest thing that happens at or before `now`. */
function nextEvent(s: PC, now: number, rules: Rules): { at: number; run: () => void } | null {
  let best: { at: number; run: () => void } | null = null;
  const consider = (at: number, run: () => void) => {
    if (at < 0 || at > now) return;
    if (!best || at < best.at) best = { at, run };
  };
  if (s.doneSince >= 0) consider(s.doneSince + rules.doneHoldMs, () => { s.fin = s.doneSince + rules.doneHoldMs; });
  if (s.baitLeaveAt >= 0) consider(s.baitLeaveAt, () => { s.loc = 'browser'; s.page = 'blank'; s.baitLeaveAt = -1; });
  for (const p of Object.values(s.people)) {
    if (p.st === 'out') consider(p.at, () => arrive(s, p));
    if (p.st === 'in' && p.relightAt >= 0) consider(p.relightAt, () => relight(s, p));
    if (p.st === 'in' && p.leaveAt >= 0) consider(p.leaveAt, () => { p.st = 'left'; p.leaveAt = -1; });
  }
  consider(s.hintAt, () => revealNext(s, s.t, rules));
  return best;
}

function arrive(s: PC, p: Person) {
  p.st = 'in';
  p.order = s.nextOrder++;
  if (p.troll === 1) { p.mic = true; p.cam = true; } // the troll ignores the settings
  else if (p.troll === 2) { p.mic = !s.muteOnEntry; p.cam = s.canStartVideo; } // the return obeys them
  else { p.mic = p.wantNoise && !s.muteOnEntry; p.cam = p.wantCam && s.canStartVideo; }
  p.loudAt = p.troll && p.mic ? s.t : -1;
}

function relight(s: PC, p: Person) {
  p.relightAt = -1;
  if (!s.canStartVideo || p.cam) return;
  p.cam = true;
  p.relit = true;
  s.relightCount++;
}

function revealNext(s: PC, now: number, rules: Rules) {
  s.hintAt = now + rules.hintEveryMs;
  const r = reqs(s);
  const next = REQ_IDS.find((id) => !r[id] && s.revealed[id] < 0);
  if (next) s.revealed[next] = now;
}

/** After anything changed at `now`: the troll, the rush, progress and the done hold. */
function recheck(s: PC, now: number, rules: Rules) {
  // The troll arrives a few seconds after our mic AND camera are first both on.
  if (s.avOnAt < 0 && s.loc === 'meeting' && s.mic && s.cam) {
    s.avOnAt = now;
    const t = newPerson('t1', rules.troll.name, now + rules.troll.afterAvOnMs);
    t.troll = 1; t.noise = 'call'; t.scene = 'dark';
    s.people[t.id] = t;
  }
  // A troll that is fully shut down leaves, and (once) comes back.
  for (const p of Object.values(s.people)) {
    if (p.troll !== 1 || p.st !== 'in' || p.leaveAt >= 0 || isLoud(p)) continue;
    p.leaveAt = now + rules.troll.leaveMs;
    if (rules.trollReturns && !s.people.t2) {
      const t = newPerson('t2', rules.troll.returnName, now + rules.troll.returnMs);
      t.troll = 2; t.noise = 'call'; t.scene = 'dark';
      s.people.t2 = t;
    }
  }
  const r = reqs(s);
  // Requirements 1-5 done: everyone still to come arrives within rushMs.
  if (s.rushAt < 0 && firstFive(r)) {
    s.rushAt = now;
    const left = waiting(s).sort((a, b) => a.at - b.at);
    const step = rules.rushMs / (left.length + 1);
    left.forEach((p, k) => { p.at = Math.min(p.at, Math.round(now + step * (k + 1))); });
  }
  // Progress resets the hint timer.
  const count = Object.values(r).filter(Boolean).length;
  if (count > s.best) { s.best = count; s.hintAt = now + rules.hintEveryMs; }
  // The 3 second hold.
  if (checkDone(s)) { if (s.doneSince < 0) s.doneSince = now; }
  else s.doneSince = -1;
}

// ---------------------------------------------------------------------------
// Taps

function setPersonMic(s: PC, p: Person, on: boolean, now: number) {
  if (p.mic === on) return;
  p.mic = on;
  if (!on && p.troll && p.loudAt >= 0) { s.kazooMs += Math.max(0, now - p.loudAt); p.loudAt = -1; }
}

/** One tap. Settles to `now` first. ok=false = nothing changed (or not allowed here). */
export function applyAction(state: PC, a: Action, now: number, rules: Rules = defaultRules): ActResult {
  const s = settle(state, now, rules);
  if (s.fin >= 0) return { ok: false, state: s };
  const t = s.t;
  const inMeeting = s.loc === 'meeting';
  const person = 'id' in a ? s.people[a.id] : undefined;
  let changed = false;
  const set = <K extends keyof PC>(k: K, v: PC[K]) => { if (s[k] !== v) { s[k] = v; changed = true; } };

  switch (a.type) {
    case 'loc':
      if (s.loc === 'desktop' || s.loc === 'browser') { set('loc', a.loc); if (a.loc === 'browser' && s.loc !== 'browser') set('page', 'blank'); }
      break;
    case 'page':
      if (s.loc === 'browser') set('page', a.page);
      break;
    case 'bait':
      // The Youth Group bookmark: its join page looks just like the real one.
      if (s.loc === 'browser') set('page', 'baitJoin');
      break;
    case 'leaveBait':
      if (s.loc === 'bait' && s.baitLeaveAt < 0) set('baitLeaveAt', t + rules.baitLeaveMs);
      break;
    case 'join':
      // Join starts dark and muted (like rejoining).
      if (s.loc === 'browser' && s.page === 'join') { set('loc', 'meeting'); s.mic = false; s.cam = false; }
      // Joining from the Youth Group page: the empty bait meeting (nothing there can tick a box).
      else if (s.loc === 'browser' && s.page === 'baitJoin') { set('loc', 'bait'); s.baitCount++; s.baitLeaveAt = -1; }
      break;
    case 'leave':
      if (inMeeting) { set('loc', 'browser'); s.page = 'join'; s.mic = false; s.cam = false; }
      break;
    case 'mic':
      if (inMeeting) set('mic', a.on);
      break;
    case 'cam':
      if (inMeeting) set('cam', a.on);
      break;
    case 'setting':
      if (inMeeting) set(a.key, a.on);
      break;
    case 'pMute':
      if (inMeeting && person?.st === 'in' && person.mic) { setPersonMic(s, person, false, t); s.muteCount++; changed = true; }
      break;
    case 'pStop':
      if (inMeeting && person?.st === 'in' && person.cam) {
        person.cam = false;
        changed = true;
        if (!person.troll && person.relights && !person.relit && s.canStartVideo) person.relightAt = t + rules.relightMs;
      }
      break;
    // ---- /dev
    case 'devLoc':
      set('loc', a.loc);
      if (a.page) set('page', a.page);
      s.baitLeaveAt = -1;
      changed = true;
      break;
    case 'devSpawn': {
      const n = Object.keys(s.people).length;
      const p = newPerson(`d${n}`, `Dev Phone (${n})`, t);
      p.wantNoise = true; p.wantCam = true; p.relights = true; p.noise = defaultContent.noises[n % 4];
      p.scene = defaultContent.scenes[n % defaultContent.scenes.length];
      s.people[p.id] = p;
      changed = true;
      break;
    }
    case 'devTroll': {
      const n = Object.keys(s.people).length;
      const p = newPerson(`t${n + 10}`, rules.troll.name, t);
      p.troll = 1; p.noise = 'call'; p.scene = 'dark';
      s.people[p.id] = p;
      changed = true;
      break;
    }
    case 'devFix':
      s.loc = 'meeting'; s.mic = true; s.cam = true; s.muteOnEntry = true; s.canStartVideo = false; s.baitLeaveAt = -1;
      recheck(s, t, rules); // schedules the troll and the rush
      for (const p of Object.values(s.people)) {
        if (p.st === 'out') { p.at = t; arrive(s, p); }
        setPersonMic(s, p, false, t); p.cam = false; p.relightAt = -1;
      }
      changed = true;
      break;
  }
  if (!changed) return { ok: false, state: s };
  s.rev++;
  if (!a.type.startsWith('dev')) s.taps[a.by] = (s.taps[a.by] ?? 0) + 1;
  recheck(s, t, rules);
  return { ok: true, state: s };
}
