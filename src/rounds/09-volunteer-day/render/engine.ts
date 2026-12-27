// The one animation loop for the whole garden, plus tapping.
// Fast-changing things stay here (out of React); React only gets a small
// HUD summary a few times a second.
import type { VolunteerDayContent } from '../content';
import type { GardenSync, TapResult } from '../sync';
import { gardenStats, type GardenStats } from '../logic/scoring';
import type { Phase, Tool } from '../logic/types';
import { burst, drawGarden, makeLayout, plotAt, plotOrigin, popFruit, renderBackground, type Layout, type LocalFx, type Particle, type PlayerLook } from './garden';

export interface HudInfo extends GardenStats {
  ready: boolean; // the rules are known (cfg arrived)
  now: number; // garden ms
  phase: Phase;
}

export interface Engine {
  stop(): void;
  resize(w: number, h: number): void;
  fps(): number;
  stats(): GardenStats | null;
  /** Tap plot i with the current tool, as if touched (used by tests). */
  tapPlot(i: number): TapResult | null;
  /** Middle of plot i in page pixels (for automated tests). */
  plotCenter(i: number): { x: number; y: number };
}

export function startEngine(o: {
  canvas: HTMLCanvasElement;
  content: VolunteerDayContent;
  sync: GardenSync;
  me: string;
  clock: () => number; // garden ms
  gardenMs: number;
  tool: () => Tool;
  active: () => boolean; // taps allowed (not before the garden opens or after the end)
  player: (id: string) => PlayerLook | null;
  onHud: (h: HudInfo) => void;
  onLock: (untilPerf: number) => void;
}): Engine {
  const c = o.content;
  const { canvas, sync } = o;
  const ctx = canvas.getContext('2d')!;
  const size = sync.size;
  const fx: LocalFx[] = Array.from({ length: size }, () => ({ wrongAt: -1e9, okAt: -1e9 }));
  const particles: Particle[] = [];
  const lastFruit: { n: number; left: number }[] = Array.from({ length: size }, () => ({ n: -1, left: 0 }));
  let L: Layout = makeLayout(300, 300, c.columns, c.rows);
  let dpr = 1;
  let bg: HTMLCanvasElement = renderBackground(L, 1);
  let lockedUntil = 0;
  let running = true;
  let frames = 0, fpsStart = performance.now(), fps = 0;
  let hudKey = '', hudAt = 0;
  let lastStats: GardenStats | null = null;

  const resize = (w: number, h: number) => {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    L = makeLayout(Math.max(100, w), Math.max(100, h), c.columns, c.rows);
    canvas.width = Math.round(L.W * dpr);
    canvas.height = Math.round(L.H * dpr);
    canvas.style.width = `${L.W}px`;
    canvas.style.height = `${L.H}px`;
    bg = renderBackground(L, dpr);
  };

  const tapPlot = (i: number): TapResult | null => {
    const perf = performance.now();
    if (!o.active() || i < 0 || i >= size) return null;
    if (perf < lockedUntil) return null; // still in the wrong-tool pause
    const r = sync.tap(i, o.tool(), o.clock());
    if (r.code === 'wrong') {
      fx[i].wrongAt = perf;
      lockedUntil = perf + c.wrongToolMs;
      o.onLock(lockedUntil);
    } else if (r.code === 'plant') {
      burst(particles, L, i, 'dirt', perf);
      fx[i].okAt = perf;
    } else if (r.code === 'meet' || r.code === 'pull') {
      fx[i].okAt = perf;
      const color = r.kind === 'water' ? '#3aa0ff' : r.kind === 'swarm' ? '#b98ce8' : '#ffe14d';
      burst(particles, L, i, r.kind === 'swarm' ? 'mist' : 'spark', perf, color);
      for (const k of r.splash ?? []) { burst(particles, L, k, 'mist', perf); fx[k].okAt = perf; }
    }
    return r;
  };

  const onPointer = (e: PointerEvent) => {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    tapPlot(plotAt(L, e.clientX - rect.left, e.clientY - rect.top));
  };
  canvas.addEventListener('pointerdown', onPointer);

  let id = requestAnimationFrame(function frame(perf) {
    if (!running) return;
    const now = o.clock();
    sync.tick();
    const views = sync.views(now);
    const plots = views.map((_, i) => sync.plot(i));

    // Fruit that disappeared (anyone picked it) pops off.
    views.forEach((v, i) => {
      const lf = lastFruit[i];
      const left = v.status === 'fruiting' ? v.fruitLeft : v.status === 'finished' ? 0 : -1;
      if (lf.n === v.n && left >= 0 && lf.left > left) {
        for (let k = left; k < lf.left; k++) popFruit(particles, L, i, v, k, perf);
      }
      lastFruit[i] = { n: v.n, left: left >= 0 ? left : 0 };
      if (left < 0) lastFruit[i].left = c.fruitPerTree;
    });

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawGarden({
      ctx, L, bg, c, views, plots, now, perf, fx, me: o.me, player: o.player, particles,
      active: o.active(), tool: o.tool(),
    });

    // HUD summary, at most ~5 times a second and only on change.
    const g = sync.garden();
    lastStats = g ? gardenStats(c, o.gardenMs, plots, views) : null;
    const s = lastStats ?? { points: 0, fruit: 0, finished: 0, lost: 0, growing: 0, allDone: false, doneAt: -1 };
    const key = `${!!g}|${Math.ceil(now / 1000)}|${s.points}|${s.growing}|${s.lost}|${s.finished}|${s.allDone}`;
    if (key !== hudKey && perf - hudAt > 180) {
      hudKey = key;
      hudAt = perf;
      o.onHud({ ...s, ready: !!g, now, phase: g ? g.phaseAt(now) : 'calm' });
    }

    frames++;
    if (perf - fpsStart >= 1000) { fps = Math.round((frames * 1000) / (perf - fpsStart)); frames = 0; fpsStart = perf; }
    // The HUD's seconds also need to tick while nothing else changes.
    if (perf - hudAt > 1000) hudKey = '';
    id = requestAnimationFrame(frame);
  });

  return {
    stop() {
      running = false;
      cancelAnimationFrame(id);
      canvas.removeEventListener('pointerdown', onPointer);
    },
    resize,
    fps: () => fps,
    stats: () => lastStats,
    tapPlot,
    plotCenter(i) {
      const r = canvas.getBoundingClientRect();
      const p = plotOrigin(L, i);
      return { x: r.left + p.x + L.S / 2, y: r.top + p.y + L.S / 2 };
    },
  };
}
