import { useEffect, useRef } from 'react';

/** Calls onTimeUp once when timeLeftMs reaches 0. */
export function useTimeUp(timeLeftMs: number, onTimeUp: () => void) {
  const fired = useRef(false);
  const cb = useRef(onTimeUp);
  cb.current = onTimeUp;
  useEffect(() => {
    if (timeLeftMs <= 0 && !fired.current) {
      fired.current = true;
      cb.current();
    }
  }, [timeLeftMs]);
}

/** Wraps onFinish so it can only ever fire once. */
export function useFinishOnce<T>(onFinish: (r: T) => void) {
  const done = useRef(false);
  const cb = useRef(onFinish);
  cb.current = onFinish;
  const finish = (r: T) => {
    if (done.current) return;
    done.current = true;
    cb.current(r);
  };
  return { finish, isDone: () => done.current };
}

/**
 * requestAnimationFrame loop. `step` gets the seconds since the last frame.
 * Stops while `running` is false (e.g. paused or finished).
 */
export function useAnimationFrame(running: boolean, step: (dtSec: number) => void) {
  const cb = useRef(step);
  cb.current = step;
  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    let id = requestAnimationFrame(function loop(now) {
      const dt = Math.min(0.05, (now - last) / 1000); // clamp after tab switch
      last = now;
      cb.current(dt);
      id = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(id);
  }, [running]);
}

/** Calls onProgress only when the rounded percent changes. */
export function useProgress(onProgress?: (p: number) => void) {
  const last = useRef(-1);
  return (percent: number) => {
    const p = Math.max(0, Math.min(100, Math.round(percent)));
    if (p !== last.current) {
      last.current = p;
      onProgress?.(p);
    }
  };
}
