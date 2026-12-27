// Play clocks for when there is no real RoundNet (solo /dev harness, Lab).
// With a RoundNet the garden uses net.roundElapsedMs(), which already stops
// while the host pauses.

/**
 * Builds a smooth play clock from the round props (time left updates a few
 * times a second). Stands still while paused and never runs backwards.
 */
export function createPropClock(perfNow: () => number = () => performance.now(), maxAheadMs = 1500) {
  let base = 0, at = perfNow(), paused = false, shown = 0;
  return {
    sync(elapsedMs: number, isPaused: boolean) { base = elapsedMs; at = perfNow(); paused = isPaused; },
    read() {
      const v = paused ? base : base + Math.min(maxAheadMs, perfNow() - at);
      shown = Math.max(shown, v);
      return shown;
    },
  };
}

/** A clock with pause, speed (time slider) and skipping, for the Lab. */
export function createSpeedClock(perfNow: () => number = () => performance.now()) {
  let value = 0, last = perfNow(), speed = 1, paused = false;
  const read = () => {
    const now = perfNow();
    if (!paused) value += (now - last) * speed;
    last = now;
    return value;
  };
  return {
    read,
    setSpeed(s: number) { read(); speed = s; },
    setPaused(p: boolean) { read(); paused = p; },
    skip(ms: number) { read(); value += ms; },
    get paused() { return paused; },
  };
}
