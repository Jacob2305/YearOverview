// Part 2: tiny top-down bowling physics. Pure, no React, fixed time step,
// so the same throw always gives the same result (and it is unit-testable).
//
// Units are inches and seconds. The ball starts at (0, 0) and rolls toward +y.
// x = sideways (0 = middle of the lane, + = right). Pins stand in the usual
// triangle with the head pin at y = headY.
//
// Easy mode (content.lane.curve): until it reaches the pins the ball slowly
// curves toward a target (the pocket on ball 1, the front standing pin on
// ball 2), so a roughly straight throw finds the pins.
import type { LaneSettings } from '../content';

export const STEP = 1 / 240; // seconds per physics step
const MAX_ROLL_SEC = 7; // safety stop for one roll

export interface Ball { x: number; y: number; vx: number; vy: number; gutter: boolean; gone: boolean }
export interface Pin {
  id: number; // 1-10, the usual numbering (1 = head pin, 7-10 = back row, left to right)
  x: number; y: number; vx: number; vy: number;
  down: boolean; // knocked over (counts)
  gone: boolean; // left the deck (into the pit or off the side)
  wobble: number; // 0..1, a light hit that did not knock it over (for drawing)
  spin: number; // radians, which way it fell (for drawing)
  fallT: number; // seconds since it was knocked over (for drawing)
}
export interface Roll { ball: Ball; pins: Pin[]; t: number; targetX: number; done: boolean }

/** A throw: sideways angle (radians, + = right) and speed (in/s). */
export interface Throw { angle: number; speed: number }

export const ALL_PINS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/** Where pin `id` stands. */
export function pinSpot(lane: LaneSettings, id: number): { x: number; y: number } {
  const row = id <= 1 ? 0 : id <= 3 ? 1 : id <= 6 ? 2 : 3;
  const first = [1, 2, 4, 7][row];
  const k = id - first;
  return { x: (k - row / 2) * lane.pinSpacing, y: lane.headY + row * lane.pinSpacing * Math.sqrt(3) / 2 };
}

/** The far end of the pin deck (pins past it fall into the pit). */
export const pitY = (lane: LaneSettings) => lane.headY + 3 * lane.pinSpacing * Math.sqrt(3) / 2 + 14;

/** Where easy mode steers the ball: the pocket, or the front standing pin. */
export function targetFor(lane: LaneSettings, standing: readonly number[]): number {
  if (standing.length === 0 || standing.length === 10) return lane.pocketX;
  const spots = standing.map((id) => pinSpot(lane, id));
  const frontY = Math.min(...spots.map((s) => s.y));
  const middle = spots.reduce((s, p) => s + p.x, 0) / spots.length;
  const front = spots.filter((s) => s.y < frontY + 1).sort((a, b) => Math.abs(a.x - middle) - Math.abs(b.x - middle))[0];
  return front.x;
}

/** Turn a finger drag into a throw. `dragAngle` = radians from straight ahead, `power` 0..1. */
export function throwFromDrag(lane: LaneSettings, dragAngle: number, power: number): Throw {
  const p = Math.max(0, Math.min(1, power));
  const angle = Math.max(-lane.maxAngle, Math.min(lane.maxAngle, dragAngle * lane.aimScale));
  return { angle, speed: lane.minSpeed + p * (lane.maxSpeed - lane.minSpeed) };
}

/** A new roll at the standing pins. */
export function startRoll(lane: LaneSettings, standing: readonly number[], th: Throw): Roll {
  return {
    ball: { x: 0, y: 0, vx: Math.sin(th.angle) * th.speed, vy: Math.cos(th.angle) * th.speed, gutter: false, gone: false },
    pins: standing.map((id) => ({ id, ...pinSpot(lane, id), vx: 0, vy: 0, down: false, gone: false, wobble: 0, spin: 0, fallT: 0 })),
    t: 0,
    targetX: targetFor(lane, standing),
    done: false,
  };
}

/** Bounce two round things apart. Returns the impact speed (0 if they were not moving toward each other). */
function collide(
  a: { x: number; y: number; vx: number; vy: number }, ma: number,
  b: { x: number; y: number; vx: number; vy: number }, mb: number,
  minDist: number, bounce: number,
): number {
  const dx = b.x - a.x, dy = b.y - a.y;
  const d2 = dx * dx + dy * dy;
  if (d2 >= minDist * minDist || d2 === 0) return 0;
  const d = Math.sqrt(d2);
  const nx = dx / d, ny = dy / d;
  // Push apart (by mass) so they don't stick.
  const overlap = minDist - d;
  const ia = 1 / ma, ib = 1 / mb;
  a.x -= nx * overlap * ia / (ia + ib); a.y -= ny * overlap * ia / (ia + ib);
  b.x += nx * overlap * ib / (ia + ib); b.y += ny * overlap * ib / (ia + ib);
  const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (vn >= 0) return 0; // already separating
  const j = -(1 + bounce) * vn / (ia + ib);
  a.vx -= j * ia * nx; a.vy -= j * ia * ny;
  b.vx += j * ib * nx; b.vy += j * ib * ny;
  return -vn;
}

/** A pin is hit: knocked over if hard enough, otherwise it just wobbles and stays put. */
function hitPin(lane: LaneSettings, p: Pin, impact: number) {
  if (p.down) return;
  if (impact >= lane.knockSpeed) {
    p.down = true;
    p.spin = Math.atan2(p.vx, p.vy);
  } else {
    p.vx = 0; p.vy = 0; p.wobble = 1;
  }
}

/** Move everything forward by one STEP. */
export function step(lane: LaneSettings, r: Roll): void {
  if (r.done) return;
  const dt = STEP;
  const b = r.ball;
  const pit = pitY(lane);
  r.t += dt;

  // ---- the ball ----
  if (!b.gone) {
    if (!b.gutter && b.y < lane.headY - 10 && lane.curve > 0) {
      b.vx += (lane.curve * (r.targetX - b.x) - lane.curveDamping * b.vx) * dt;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (!b.gutter && Math.abs(b.x) > lane.laneHalf) {
      b.gutter = true; // rolls on in the gutter, can't touch pins
      b.vx = 0;
      b.x = Math.sign(b.x) * (lane.laneHalf + lane.ballRadius);
    }
    if (b.y > pit + 20) b.gone = true;
  }

  // ---- the pins ----
  for (const p of r.pins) {
    if (p.gone) continue;
    if (p.wobble > 0) p.wobble = Math.max(0, p.wobble - dt * 1.5);
    if (p.down) p.fallT += dt;
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > 0) {
      const slow = Math.max(0, sp - lane.pinFriction * dt) / sp;
      p.vx *= slow; p.vy *= slow;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (Math.abs(p.x) > lane.wallHalf) { p.x = Math.sign(p.x) * lane.wallHalf; p.vx *= -0.6; }
    if (Math.abs(p.x) > lane.laneHalf + lane.pinRadius) p.down = true; // fell off the deck into the gutter
    if (p.y > pit) { p.down = true; p.gone = true; }
    if (p.y < lane.headY - 40) p.vy = Math.abs(p.vy) * 0.5; // don't fly back up the lane
  }

  // ---- hits ----
  if (!b.gone && !b.gutter) {
    for (const p of r.pins) {
      if (p.gone) continue;
      const impact = collide(b, lane.ballMass, p, lane.pinMass, lane.ballRadius + lane.pinRadius, lane.bounce);
      if (impact > 0) hitPin(lane, p, impact);
    }
  }
  for (let i = 0; i < r.pins.length; i++) {
    for (let j = i + 1; j < r.pins.length; j++) {
      const p = r.pins[i], q = r.pins[j];
      if (p.gone || q.gone) continue;
      if (!p.down && !q.down) continue; // two standing pins never push each other
      const impact = collide(p, lane.pinMass, q, lane.pinMass, 2 * lane.pinRadius, lane.bounce);
      if (impact > 0) { hitPin(lane, p, impact); hitPin(lane, q, impact); }
    }
  }
  // Standing pins never slide.
  for (const p of r.pins) if (!p.down) { p.vx = 0; p.vy = 0; }

  // ---- finished? ball gone and pins still (or the safety stop) ----
  const still = r.pins.every((p) => p.gone || Math.hypot(p.vx, p.vy) < 2);
  if ((b.gone && still) || r.t > MAX_ROLL_SEC) r.done = true;
}

/** Run a whole roll at once (tests, bots). */
export function simulateRoll(lane: LaneSettings, standing: readonly number[], th: Throw): Roll {
  const r = startRoll(lane, standing, th);
  while (!r.done) step(lane, r);
  return r;
}

/** Pin ids knocked over / still standing after a roll. */
export const knockedIds = (r: Roll) => r.pins.filter((p) => p.down).map((p) => p.id);
export const standingIds = (r: Roll) => r.pins.filter((p) => !p.down).map((p) => p.id);

// ---------------------------------------------------------------- frames

export type FrameKind = 'strike' | 'spare' | 'open';
export interface FrameResult { kind: FrameKind; pins: number }

/**
 * After the rolls so far in a frame (pins knocked per roll): the result once
 * the frame is over, or null if another ball is due.
 */
export function frameResult(rolls: readonly number[], ballsPerFrame = 2): FrameResult | null {
  if (rolls.length === 0) return null;
  const total = rolls.reduce((s, n) => s + n, 0);
  if (rolls[0] >= 10) return { kind: 'strike', pins: 10 };
  if (total >= 10) return { kind: 'spare', pins: 10 };
  if (rolls.length >= ballsPerFrame) return { kind: 'open', pins: total };
  return null;
}

const rank = (f: FrameResult | null | undefined) => (!f ? -1 : f.kind === 'strike' ? 30 : f.kind === 'spare' ? 20 : f.pins);

/** The better of two frame results (strike > spare > most pins). */
export function betterFrame(a: FrameResult | null | undefined, b: FrameResult | null | undefined): FrameResult | null {
  return rank(b) > rank(a) ? b ?? null : a ?? null;
}
