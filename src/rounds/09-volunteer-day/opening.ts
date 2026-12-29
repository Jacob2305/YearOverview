// Watches the team's shared values for the garden opening time and the
// "ready" flags (rules in logic/opening.ts). Used by the game and the Lab bots.
import type { RoundNet } from '../types';
import { openAt, OPEN_KEY, proposeOpen, readyKey } from './logic/opening';

export interface Opening {
  /** Round time (ms) the garden opens. */
  openAt(): number;
  /** Garden time: negative before it opens. */
  gardenClock(): number;
  /** The shared values seen so far (only `open` and `ready-*`). */
  shared(): Record<string, unknown>;
  /** I'm done with the practice. */
  markReady(): void;
  /** If everyone online is ready, ask to open (safe to call often). */
  check(): void;
  /** The leader skips the practice for the whole team: open after the countdown. */
  openNow(): void;
  /** Start listening (returns stop). */
  start(): () => void;
}

export function watchOpening(net: RoundNet, practiceMs: number, countdownMs: number, onChange?: () => void): Opening {
  let shared: Record<string, unknown> = {};
  let sig = '';
  let asked = false;
  let iAmReady = false;
  const myKey = readyKey(net.me.id);
  const listen = (all: Record<string, unknown>) => {
    // These values are written once and never change, so keep everything
    // seen so far: an older snapshot arriving late must not undo a newer one.
    const mine: Record<string, unknown> = { ...shared };
    for (const k of Object.keys(all)) if (k === OPEN_KEY || k.startsWith('ready-')) mine[k] = all[k];
    const s = JSON.stringify(mine);
    if (s === sig) return; // a plot changed, not the opening
    sig = s;
    shared = mine;
    api.check();
    onChange?.();
  };
  const api: Opening = {
    openAt: () => openAt(shared, practiceMs),
    gardenClock: () => net.roundElapsedMs() - openAt(shared, practiceMs),
    shared: () => shared,
    markReady() {
      if (iAmReady) return;
      iAmReady = true;
      shared = { ...shared, [myKey]: true }; // show it at once
      net.setOnce(myKey, true).catch(() => {});
      api.check();
      onChange?.();
    },
    openNow() {
      net.setOnce(OPEN_KEY, Math.round(net.roundElapsedMs() + countdownMs)).catch(() => {});
    },
    check() {
      if (asked) return;
      const at = proposeOpen(net.teammates, shared, net.roundElapsedMs(), practiceMs, countdownMs);
      if (at == null) return;
      asked = true;
      net.setOnce(OPEN_KEY, at).catch(() => { asked = false; });
    },
    start: () => net.onShared(net.me.teamId, (all) => listen(all)),
  };
  return api;
}
