// Game loop with a fixed update step, so the kitchen plays the same at
// 30 Hz and 120 Hz. `step` runs a whole number of times per frame, `render`
// once per frame.

export interface Loop {
  stop(): void;
  /** Frames per second over the last second. */
  fps(): number;
}

export function startLoop(o: { stepMs: number; step: (dtMs: number) => void; render: (nowMs: number) => void }): Loop {
  let acc = 0;
  let last = performance.now();
  let frames = 0;
  let fpsStart = last;
  let fps = 0;
  let id = 0;
  let running = true;

  const frame = (now: number) => {
    if (!running) return;
    acc += Math.min(250, now - last); // after a tab switch, don't try to catch up for ages
    last = now;
    let n = 0;
    while (acc >= o.stepMs && n < 10) {
      o.step(o.stepMs);
      acc -= o.stepMs;
      n++;
    }
    if (n === 10) acc = 0;
    o.render(now);
    frames++;
    if (now - fpsStart >= 1000) {
      fps = Math.round((frames * 1000) / (now - fpsStart));
      frames = 0;
      fpsStart = now;
    }
    id = requestAnimationFrame(frame);
  };
  id = requestAnimationFrame(frame);

  return {
    stop() { running = false; cancelAnimationFrame(id); },
    fps: () => fps,
  };
}
