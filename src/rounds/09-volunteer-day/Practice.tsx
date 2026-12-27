// The one-tree practice, on this phone only (no network, no timer). The tree
// is drawn by the real garden drawing code; the steps are in logic/practice.ts.
// The tool row at the bottom is the real one (Game.tsx passes the tool in).
import { useEffect, useRef, useState } from 'react';
import type { VolunteerDayContent } from './content';
import { emptyPlot } from './logic/garden';
import { practiceTap, practiceTool, practiceView, startPractice, growingIn, type PracticeState } from './logic/practice';
import type { Tool } from './logic/types';
import { burst, drawGarden, makeLayout, plotAt, popFruit, renderBackground, type LocalFx, type Particle } from './render/garden';
import { drawTree } from './render/tree';

const INK = '#3b2a20';
const MAX_PLOT = 250; // the practice plot is at most this big (px)

export function Practice({ c, tool, onReady, onHint }: { c: VolunteerDayContent; tool: Tool; onReady: () => void; onHint: (t: Tool | null) => void }) {
  const p = c.text.practice;
  const [state, setState] = useState<PracticeState>(startPractice);
  const [wrong, setWrong] = useState(false);
  const [, setTick] = useState(0); // re-render when a "Growing…" wait ends
  const stateRef = useRef(state);
  stateRef.current = state;
  const toolRef = useRef(tool);
  toolRef.current = tool;
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startPerf = useRef(performance.now());
  const clock = () => performance.now() - startPerf.current;

  // ---- drawing loop + taps (same drawing as the real garden, one plot) ----
  useEffect(() => {
    const canvas = canvasRef.current!, box = boxRef.current!;
    const ctx = canvas.getContext('2d')!;
    const fx: LocalFx[] = [{ wrongAt: -1e9, okAt: -1e9 }];
    const particles: Particle[] = [];
    const plots = [emptyPlot()];
    let L = makeLayout(200, 200, 1, 1), dpr = 1, bg = renderBackground(L, 1);
    const fit = () => {
      const s = Math.max(100, Math.min(MAX_PLOT, box.clientWidth, box.clientHeight));
      dpr = Math.min(2, window.devicePixelRatio || 1);
      L = makeLayout(s, s, 1, 1);
      canvas.width = Math.round(L.W * dpr);
      canvas.height = Math.round(L.H * dpr);
      canvas.style.width = `${L.W}px`;
      canvas.style.height = `${L.H}px`;
      bg = renderBackground(L, dpr);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(box);

    const onPointer = (e: PointerEvent) => {
      e.preventDefault();
      const r = canvas.getBoundingClientRect();
      if (plotAt(L, e.clientX - r.left, e.clientY - r.top) !== 0) return;
      const perf = performance.now(), now = clock();
      const before = practiceView(c, stateRef.current, now);
      const res = practiceTap(c, stateRef.current, toolRef.current, now);
      if (res.code === 'wrong') {
        fx[0].wrongAt = perf;
        setWrong(true);
      } else if (res.code !== 'wait' && res.code !== 'none') {
        setWrong(false);
        fx[0].okAt = perf;
        if (res.code === 'plant') burst(particles, L, 0, 'dirt', perf);
        else if (res.code === 'pick') popFruit(particles, L, 0, before, before.fruitLeft - 1, perf);
        else {
          const color = res.kind === 'water' ? '#3aa0ff' : res.kind === 'swarm' ? '#b98ce8' : '#ffe14d';
          burst(particles, L, 0, res.kind === 'swarm' ? 'mist' : 'spark', perf, color);
        }
        stateRef.current = res.state;
        setState(res.state);
      }
    };
    canvas.addEventListener('pointerdown', onPointer);

    let id = requestAnimationFrame(function frame(perf) {
      const now = clock();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawGarden({
        ctx, L, bg, c, views: [practiceView(c, stateRef.current, now)], plots, now, perf, fx,
        me: 'me', player: () => null, particles, active: true, tool: toolRef.current,
      });
      id = requestAnimationFrame(frame);
    });
    return () => { cancelAnimationFrame(id); canvas.removeEventListener('pointerdown', onPointer); ro.disconnect(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c]);

  // Show the ask's line once the tree has grown into the step.
  const growing = growingIn(c, state, clock());
  useEffect(() => {
    if (!growing) return;
    const t = setTimeout(() => setTick((n) => n + 1), Math.max(50, c.practiceGrowMs - (clock() - state.at) + 30));
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [growing, state]);

  // The arrow over the tool to use (none while it grows, for fruit or when done).
  const hint = growing ? null : practiceTool(state);
  useEffect(() => { onHint(hint); }, [hint]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => onHint(null), []); // eslint-disable-line react-hooks/exhaustive-deps
  // A wrong-tool line goes away after a moment.
  useEffect(() => {
    if (!wrong) return;
    const t = setTimeout(() => setWrong(false), 1800);
    return () => clearTimeout(t);
  }, [wrong]);

  const view = practiceView(c, state, clock());
  const line = growing ? p.grow
    : state.step === 'fruit' ? `${p.fruit} (${state.picked}/${c.fruitPerTree})`
    : p[state.step];
  const stage = state.step === 'plant' ? -1 : view.stage;

  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 5, background: '#bfe8a0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, padding: '4px 8px 8px' }}>
      <LifeStrip c={c} stage={stage} />
      <div role="status" style={{
        width: '100%', maxWidth: 420, minHeight: 50, display: 'grid', placeItems: 'center', textAlign: 'center',
        background: wrong ? '#ffe0e0' : '#fffaf0', border: `3px solid ${INK}`, borderRadius: 14, padding: '4px 10px',
        fontSize: 18, fontWeight: 900, lineHeight: 1.2,
      }}>
        {wrong && state.step !== 'done' ? `✖ ${p.wrong}` : line}
      </div>
      <div ref={boxRef} style={{ flex: 1, minHeight: 0, width: '100%', display: 'grid', placeItems: 'center' }}>
        <canvas ref={canvasRef} style={{ display: 'block', touchAction: 'none' }} aria-label={p.title} />
      </div>
      {state.step === 'done' ? (
        <div style={{ display: 'flex', gap: 8, width: '100%', maxWidth: 420 }}>
          <button className="secondary" style={{ flex: 1, minHeight: 52, fontSize: 16 }}
            onClick={() => { startPerf.current = performance.now(); setWrong(false); setState(startPractice()); }}>{p.again}</button>
          <button className="big" style={{ flex: 1.4, minHeight: 52, fontSize: 20 }} onClick={onReady}>{p.ready}</button>
        </div>
      ) : (
        <button className="secondary" style={{ minHeight: 48, fontSize: 16, padding: '0 18px' }} onClick={onReady}>{p.skip}</button>
      )}
    </div>
  );
}

/** The tree's life, left to right; the current stage is boxed and bold, later ones faded. */
function LifeStrip({ c, stage }: { c: VolunteerDayContent; stage: number }) {
  const names = c.text.practice.lifespan;
  return (
    <div aria-label={names.join(' → ')} style={{ display: 'grid', gridTemplateColumns: `repeat(${names.length}, 1fr)`, gap: 2, width: '100%', maxWidth: 420 }}>
      {names.map((name, k) => {
        const now = k === stage, later = k > stage;
        return (
          <div key={name} aria-current={now ? 'step' : undefined} style={{
            display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: 0, borderRadius: 10, padding: '1px 0',
            border: now ? `3px solid ${INK}` : '3px solid transparent', background: now ? '#ffd23f' : 'transparent',
            opacity: later ? 0.45 : 1,
          }}>
            <MiniTree stage={k} />
            <span style={{ fontSize: 16, fontWeight: now ? 900 : 700, lineHeight: 1.05, textDecoration: now ? 'underline' : 'none' }}>{name}</span>
          </div>
        );
      })}
    </div>
  );
}

const MINI_GROWTH = [0.05, 0.25, 0.55, 0.85, 1, 1];

function MiniTree({ stage }: { stage: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const size = 40;
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(size * dpr);
    cv.height = Math.round(size * dpr);
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, size / 2 * dpr, size / 2 * dpr);
    drawTree(ctx, size, { stage, growth: MINI_GROWTH[stage], mood: stage >= 4 ? 'joy' : 'happy', fruit: stage === 4 ? 10 : 0, sway: 0, look: [0, 0] });
  }, [stage]);
  return <canvas ref={ref} aria-hidden style={{ width: size, height: size, display: 'block', pointerEvents: 'none' }} />;
}
