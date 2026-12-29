// One kitchen on screen: tickets, a top bar, the canvas (drawn by the engine
// in play/engine.ts), the joystick and the Grab / Knead (Mash) buttons.
// Used for the real shared kitchen AND the practice kitchen (which gets its
// own map, a local net and a guide arrow).
import { useEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import type { RoundNet } from '../types';
import type { TangYuanContent } from './content';
import { StarBar, Tickets, roundCss } from './Hud';
import { compactMap } from './logic/map';
import { targetsFor } from './logic/scoring';
import type { Kitchen, TileKey } from './logic/types';
import { startEngine, type ButtonsUi, type Engine, type HudUi } from './play/engine';
import type { Stick } from './play/joystick';
import type { AuntieMood } from './render/kitchen';

const HAND_KEY = 'tangyuan-left-handed';
// The tickets, star bar and buttons stay phone-width (centred) on a big screen.
const ring = { borderRadius: '50%', border: '4px solid #3b2a20', background: 'rgba(255,255,255,0.75)', boxSizing: 'border-box' } as const;
const knob = { width: 48, height: 48, borderRadius: '50%', border: '3px solid #fff', background: '#e8505b', boxShadow: '0 3px 0 #3b2a20', boxSizing: 'border-box' } as const;
const narrow = { width: '100%', maxWidth: 600, margin: '0 auto' };

export interface KitchenScreenProps {
  content: TangYuanContent; // the practice kitchen passes its own map and times
  net: RoundNet;
  seed: string;
  kitchenMs: number;
  plan?: string;
  clock: () => number; // kitchen time (negative before it opens)
  players: () => number;
  guide?: (v: Kitchen) => TileKey | null;
  onHud?: (h: HudUi) => void;
  onEngine?: (e: Engine | null) => void;
  /** Replaces the star bar (the practice kitchen shows its steps there). */
  top?: ReactNode;
  /** Drawn over everything (waiting card, end card). */
  overlay?: ReactNode;
}

export function KitchenScreen(p: KitchenScreenProps) {
  const c = p.content;
  const [hud, setHud] = useState<HudUi>({ orders: [], points: 0, served: 0, missed: 0, now: -1, endAt: p.kitchenMs, players: p.players(), ready: false });
  const [buttons, setButtons] = useState<ButtonsUi>({ grabLabel: c.text.verbs.none, grabOk: false, workLabel: c.text.work.none, workIcon: c.text.workIcons.none, workOk: false, workP: 0, working: false });
  const [hint, setHint] = useState<{ text: string; n: number } | null>(null);
  const [auntie, setAuntie] = useState<{ line: string; mood: AuntieMood; n: number } | null>(null);
  const [leftHanded, setLeftHanded] = useState(() => {
    try { const v = localStorage.getItem(HAND_KEY); return v == null ? c.leftHandedDefault : v === '1'; } catch { return c.leftHandedDefault; }
  });
  const [moved, setMoved] = useState(false); // the joystick wiggles until it is first used
  const [tile, setTile] = useState(40);

  const surfaceRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const zoneRef = useRef<HTMLDivElement>(null); // the move zone (the only place the joystick starts)
  const homeRef = useRef<HTMLDivElement>(null); // the resting joystick, always shown there
  const baseRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<Engine | null>(null);
  // Callbacks may change every render; the engine reads the latest ones.
  const props = useRef(p);
  props.current = p;

  // ---- start the engine once ----
  useEffect(() => {
    let hintN = 0, auntieN = 0;
    const drawStick = (s: Stick) => {
      const b = baseRef.current, k = knobRef.current;
      if (!b || !k) return;
      b.style.display = k.style.display = s.active ? 'block' : 'none';
      if (homeRef.current) homeRef.current.style.visibility = s.active ? 'hidden' : 'visible';
      if (s.active) {
        setMoved(true);
        b.style.transform = `translate(${s.baseX}px, ${s.baseY}px)`;
        k.style.transform = `translate(${s.knobX}px, ${s.knobY}px)`;
      }
    };
    const inMoveZone = (x: number, y: number) => {
      const z = zoneRef.current?.getBoundingClientRect(), s = surfaceRef.current?.getBoundingClientRect();
      if (!z || !s) return false;
      const cx = x + s.left, cy = y + s.top;
      return cx >= z.left && cx <= z.right && cy >= z.top && cy <= z.bottom;
    };
    const e = startEngine({
      canvas: canvasRef.current!, surface: surfaceRef.current!, content: c, net: p.net, seed: p.seed, kitchenMs: p.kitchenMs, plan: p.plan,
      clock: () => props.current.clock(), players: () => props.current.players(), inMoveZone,
      onButtons: setButtons,
      onHud: (h) => { setHud(h); props.current.onHud?.(h); },
      onHint: (text) => setHint({ text, n: ++hintN }),
      onAuntie: (line, mood) => setAuntie({ line, mood, n: ++auntieN }),
      onStick: drawStick,
      guide: p.guide ? (v) => props.current.guide?.(v) ?? null : undefined,
    });
    engineRef.current = e;
    props.current.onEngine?.(e);
    return () => { props.current.onEngine?.(null); e.stop(); engineRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.net]);

  // ---- fit the kitchen to the space left between the HUD and the buttons ----
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const [w, h] = [compactMap(c.map)[0].length, c.map.length];
    const fit = () => {
      const T = Math.floor(Math.min(el.clientWidth / w, el.clientHeight / h, 72));
      setTile(T);
      engineRef.current?.resize(T);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [c.map]);

  // Hints and Auntie's lines fade after a moment.
  useEffect(() => { if (!hint) return; const t = setTimeout(() => setHint(null), 1400); return () => clearTimeout(t); }, [hint]);
  useEffect(() => { if (!auntie) return; const t = setTimeout(() => setAuntie(null), 2600); return () => clearTimeout(t); }, [auntie]);

  const targets = targetsFor(hud.players, c.starTargets);
  const kitchenW = compactMap(c.map)[0].length * tile;
  const win = useMemo(() => {
    const rows = compactMap(c.map);
    for (let y = 0; y < rows.length; y++) { const x = rows[y].indexOf('O'); if (x >= 0) return [x, y]; }
    return [rows[0].length - 1, 0];
  }, [c.map]);

  const press = (fn: () => void) => (e: PointerEvent) => { e.preventDefault(); fn(); };
  const grabBtn = (
    <button className="ty-btn" onPointerDown={press(() => engineRef.current?.grab())}
      style={{ width: 86, height: 86, fontSize: 16, background: buttons.grabOk ? '#ffd23f' : '#f3ead8', opacity: buttons.grabOk ? 1 : 0.8 }}>
      <span>✋<br />{buttons.grabLabel}</span>
    </button>
  );
  const workBtn = (
    <button className="ty-btn" onPointerDown={press(() => engineRef.current?.work())}
      style={{
        width: 72, height: 72, fontSize: 16, opacity: buttons.workOk || buttons.workP > 0 ? 1 : 0.7,
        background: buttons.workP > 0
          ? `conic-gradient(${buttons.working ? '#27ae60' : '#f2a900'} ${buttons.workP * 360}deg, #fffdf6 0)`
          : buttons.workOk ? '#9fd8ff' : '#f3ead8',
      }}>
      <span style={{ background: buttons.workP > 0 ? 'rgba(255,255,255,0.85)' : undefined, borderRadius: 8, padding: '0 2px' }}>{buttons.workIcon}<br />{buttons.workLabel}</span>
    </button>
  );
  const swapBtn = (
    <button className="secondary" aria-label={c.text.swapSides} title={c.text.swapSides}
      onClick={() => setLeftHanded((v) => { try { localStorage.setItem(HAND_KEY, v ? '0' : '1'); } catch { /* private mode */ } return !v; })}
      style={{ padding: '0 10px', minHeight: 48, fontSize: 16, boxShadow: 'none' }}>⇄ {c.text.swapSides}</button>
  );

  return (
    <div ref={surfaceRef} style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', background: '#fff6e6', paddingBottom: 'env(safe-area-inset-bottom)', paddingLeft: 'env(safe-area-inset-left)', paddingRight: 'env(safe-area-inset-right)' }}>
      <style>{roundCss}</style>
      <div style={narrow}>
        <Tickets orders={hud.orders} now={hud.now} content={c} />
        {p.top ?? <StarBar points={hud.points} targets={targets} timeLeftMs={hud.endAt - Math.max(0, hud.now)} />}
      </div>
      <div ref={stageRef} style={{ flex: 1, minHeight: 0, position: 'relative', display: 'grid', placeItems: 'center' }}>
        <div style={{ position: 'relative', lineHeight: 0 }}>
          <canvas ref={canvasRef} style={{ display: 'block', borderRadius: 8, border: '3px solid #3b2a20', boxSizing: 'content-box' }} />
          {auntie && (
            <div key={auntie.n} className="ty-pop" style={{
              position: 'absolute', right: tile * 1.05, top: Math.max(0, (win[1] - 0.4) * tile), maxWidth: kitchenW * 0.6,
              background: auntie.mood === 'cross' ? '#ffe1e1' : '#ffffff', border: '3px solid #3b2a20', borderRadius: 14,
              padding: '4px 10px', fontSize: 16, fontWeight: 800, lineHeight: 1.2, zIndex: 5,
            }}>{auntie.line}</div>
          )}
          {hint && (
            <div key={hint.n} className="ty-pop" style={{
              position: 'absolute', left: '50%', bottom: 6, transform: 'translateX(-50%)', width: 'max-content', maxWidth: '94%', textAlign: 'center',
              background: '#3b2a20', color: '#fff', borderRadius: 12, padding: '6px 12px', fontSize: 16, fontWeight: 800, lineHeight: 1.2, zIndex: 6,
            }}>{hint.text}</div>
          )}
        </div>
      </div>
      <div style={{ ...narrow, display: 'flex', flexDirection: leftHanded ? 'row-reverse' : 'row', alignItems: 'stretch', gap: 8, padding: '4px 8px 6px' }}>
        {/* The move zone: the joystick only works in here, and rests here when nobody touches it. */}
        <div ref={zoneRef} role="img" aria-label={c.text.moveZone} style={{ flex: 1, minWidth: 0, position: 'relative', borderRadius: 18, border: '3px dashed #3b2a20', background: '#ffe9b8', display: 'grid', placeItems: 'center', touchAction: 'none' }}>
          <strong style={{ position: 'absolute', top: 2, left: 8, fontSize: 16, pointerEvents: 'none' }}>{c.text.moveZone}</strong>
          <div ref={homeRef} style={{ ...ring, position: 'relative', top: 8, width: c.joystickRadius * 2, height: c.joystickRadius * 2, display: 'grid', placeItems: 'center', pointerEvents: 'none' }}>
            {(['▲', '▶', '▼', '◀'] as const).map((a, i) => (
              <span key={a} aria-hidden style={{ position: 'absolute', fontSize: 14, lineHeight: 1, color: '#3b2a20', ...[{ top: 3 }, { right: 4 }, { bottom: 3 }, { left: 4 }][i] }}>{a}</span>
            ))}
            <div className={moved ? undefined : 'ty-stick'} style={knob} />
          </div>
        </div>
        <div style={{ flex: 'none', display: 'flex', flexDirection: 'column', gap: 4, alignItems: leftHanded ? 'flex-start' : 'flex-end' }}>
          {swapBtn}
          <div style={{ display: 'flex', flexDirection: leftHanded ? 'row-reverse' : 'row', gap: 10, alignItems: 'center' }}>
            {workBtn}
            {grabBtn}
          </div>
        </div>
      </div>
      {/* The joystick while a thumb is on it (moved by the engine, not React). */}
      <div ref={baseRef} style={{ ...ring, display: 'none', position: 'absolute', left: -c.joystickRadius, top: -c.joystickRadius, width: c.joystickRadius * 2, height: c.joystickRadius * 2, pointerEvents: 'none', zIndex: 20 }} />
      <div ref={knobRef} style={{ ...knob, display: 'none', position: 'absolute', left: -24, top: -24, pointerEvents: 'none', zIndex: 21 }} />
      {p.overlay}
    </div>
  );
}
