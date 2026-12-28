// Section 2: "4 on a Couch", the pure rules (no React).
//
// Seats are numbered clockwise around the circle: 0..couchSize-1 are the
// couch (left to right), the seat after it starts empty, then the chairs.
// "Right" of seat i is i+1, "left" is i-1 (wrapping around the circle).
// People are numbered 0..P-1 in their starting seat order; each holds the
// secret name of another person (names[p] = index of that person's real name).
// A person keeps their secret name all game, wherever they sit.
import { makeRng, type Rng } from '../../../ui/rng';
import type { Team } from '../content';

export interface CouchState {
  seats: number[]; // seat -> person, -1 = the empty seat
  names: number[]; // person -> whose real name is their secret name
}

export interface CouchSetup {
  pool: number[]; // person -> index in content.couch.namePool
  teams: Team[]; // person -> team
  start: CouchState;
}

/** One person in a fixed circle (content.couch.circle): their name, colour and the secret name they start with. */
export interface CircleSeat { name: string; team: Team; secretName: string }

export interface CouchConfig {
  people: number;
  couchSize: number;
  namePool?: readonly string[];
  circle?: readonly CircleSeat[]; // fixed circle: the same people, seats and secret names every game
}

/**
 * The fixed circle from the config, or null if it is missing or broken
 * (a name not in the pool, a secret name nobody has, someone holding their own name).
 */
export function fixedSetup(cfg: CouchConfig): CouchSetup | null {
  const circle = cfg.circle, pool = cfg.namePool;
  if (!circle?.length || !pool) return null;
  const idx = circle.map((p) => pool.indexOf(p.name));
  const names = circle.map((p) => circle.findIndex((q) => q.name === p.secretName));
  const ok = idx.every((i) => i >= 0)
    && new Set(idx).size === idx.length
    && names.every((n, p) => n >= 0 && n !== p)
    && new Set(names).size === names.length;
  if (!ok) return null;
  const seats: number[] = [];
  for (let p = 0; p < circle.length; p++) {
    if (p === cfg.couchSize) seats.push(-1); // the empty seat: right of the couch
    seats.push(p);
  }
  if (seats.length === circle.length) seats.push(-1);
  return { pool: idx, teams: circle.map((p) => p.team), start: { seats, names } };
}

/** A random order of 0..n-1 where nobody keeps their own number (nobody has their own name). */
export function derangement(n: number, rng: Rng): number[] {
  const ids = Array.from({ length: n }, (_, i) => i);
  if (n < 2) return ids;
  for (;;) {
    const order = rng.shuffle(ids);
    if (order.every((v, i) => v !== i)) return order;
  }
}

/**
 * The circle for one phone: who sits where, their teams and secret names.
 * A fixed circle in the config (content.couch.circle) always wins, so it never
 * changes between teams, rooms or replays. Without one: same seed = same circle.
 */
export function makeSetup(seed: string, poolSize: number, cfg: CouchConfig): CouchSetup {
  const fixed = fixedSetup(cfg);
  if (fixed) return fixed;
  if (cfg.circle?.length) console.warn('[ywc] content.couch.circle is broken (unknown name, missing secret name, or someone holds their own name): using a random circle');
  const rng = makeRng(`${seed}:couch`);
  const people = Math.min(cfg.people, poolSize);
  const pool = rng.shuffle(Array.from({ length: poolSize }, (_, i) => i)).slice(0, people);
  const first: Team = rng.next() < 0.5 ? 'r' : 'b';
  const other: Team = first === 'r' ? 'b' : 'r';
  const teams = pool.map((_, k) => (k % 2 === 0 ? first : other)); // alternating around the circle
  const seats: number[] = [];
  for (let p = 0; p < people; p++) {
    if (p === cfg.couchSize) seats.push(-1); // the empty seat: right of the couch
    seats.push(p);
  }
  if (seats.length === people) seats.push(-1); // (only if the couch is the whole circle)
  return { pool, teams, start: { seats, names: derangement(people, rng) } };
}

export const leftOf = (seat: number, seatCount: number) => (seat - 1 + seatCount) % seatCount;
export const emptySeat = (s: CouchState) => s.seats.indexOf(-1);
/** The seat of the person who calls next: just left of the empty seat. */
export const callerSeat = (s: CouchState) => leftOf(emptySeat(s), s.seats.length);
export const callerOf = (s: CouchState) => s.seats[callerSeat(s)];
/** The person who holds secret name `name` right now. */
export const holderOf = (s: CouchState, name: number) => s.names.indexOf(name);
export const seatOf = (s: CouchState, person: number) => s.seats.indexOf(person);

export type MoveResult =
  | { ok: false; reason: 'self' | 'unknown' }
  | { ok: true; next: CouchState; caller: number; mover: number; from: number; to: number };

/**
 * The caller calls secret name `name`: its holder moves into the empty seat.
 * Secret names belong to the PERSON, not the seat, and never change during the
 * game (owner 2026-12-27): if Jacob's secret name is "Andrew", he is still
 * "Andrew" after he moves.
 */
export function callName(s: CouchState, name: number): MoveResult {
  const caller = callerOf(s);
  const mover = holderOf(s, name);
  if (mover < 0) return { ok: false, reason: 'unknown' };
  if (mover === caller) return { ok: false, reason: 'self' };
  const from = seatOf(s, mover);
  const to = emptySeat(s);
  const seats = [...s.seats];
  seats[to] = mover;
  seats[from] = -1;
  return { ok: true, next: { seats, names: s.names }, caller, mover, from, to };
}

/** Team letters by seat, '.' for the empty seat, e.g. "rbrb.rbrbrb". */
export const colorsOf = (s: CouchState, teams: readonly Team[]) => s.seats.map((p) => (p < 0 ? '.' : teams[p])).join('');

/** How many couch seats hold `team`. */
export const couchCount = (s: CouchState, teams: readonly Team[], team: Team, couchSize: number) =>
  s.seats.slice(0, couchSize).filter((p) => p >= 0 && teams[p] === team).length;

export const isWon = (s: CouchState, teams: readonly Team[], team: Team, couchSize: number) =>
  couchCount(s, teams, team, couchSize) === couchSize;

/**
 * Shortest list of moves to win, as the seats whose person moves each turn.
 * Only the team colours matter for this (any name can be called), so the
 * search is small: about 2,800 states for 10 people. [] = already won,
 * null = impossible (never happens with a legal setup).
 */
export function solve(colors: string, team: Team, couchSize: number): number[] | null {
  const won = (c: string) => [...c.slice(0, couchSize)].every((x) => x === team);
  if (won(colors)) return [];
  const n = colors.length;
  const back = new Map<string, { prev: string; seat: number }>([[colors, { prev: '', seat: -1 }]]);
  let frontier = [colors];
  while (frontier.length) {
    const nextFrontier: string[] = [];
    for (const c of frontier) {
      const e = c.indexOf('.');
      const caller = leftOf(e, n);
      for (let s = 0; s < n; s++) {
        if (s === e || s === caller) continue;
        const arr = [...c];
        arr[e] = arr[s];
        arr[s] = '.';
        const k = arr.join('');
        if (back.has(k)) continue;
        back.set(k, { prev: c, seat: s });
        if (won(k)) {
          const path: number[] = [];
          for (let at = k; at !== colors; at = back.get(at)!.prev) path.unshift(back.get(at)!.seat);
          return path;
        }
        nextFrontier.push(k);
      }
    }
    frontier = nextFrontier;
  }
  return null;
}

/** Fewest turns to win from here. */
export function minTurns(s: CouchState, teams: readonly Team[], team: Team, couchSize: number): number {
  return solve(colorsOf(s, teams), team, couchSize)?.length ?? 99;
}

/** The secret name to call for the best next move (for bots), or null if already won. */
export function bestCall(s: CouchState, teams: readonly Team[], team: Team, couchSize: number): number | null {
  const path = solve(colorsOf(s, teams), team, couchSize);
  if (!path || !path.length) return null;
  return s.names[s.seats[path[0]]];
}
