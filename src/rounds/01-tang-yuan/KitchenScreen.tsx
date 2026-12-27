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
  const leftRef = useRef(leftHanded);
  leftRef.current = leftHanded;
  const [tile, setTile] = useState(40);

  const surfaceRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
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
      if (s.active) {
        b.style.transform = `translate(${s.baseX}px, ${s.baseY}px)`;
        k.style.transform = `translate(${s.knobX}px, ${s.knobY}px)`;
      }
    };
    const e = startEngine({
      canvas: canvasRef.current!, surface: surfaceRef.current!, content: c, net: p.net, seed: p.seed, kitchenMs: p.kitchenMs, plan: p.plan,
      clock: () => props.current.clock(), players: () => props.current.players(), leftHanded: () => leftRef.current,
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
      style={{ padding: 0, width: 48, height: 48, fontSize: 18, boxShadow: 'none', alignSelf: 'flex-end' }}>⇄</button>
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
      <div style={{ ...narrow, display: 'flex', flexDirection: leftHanded ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'space-between', padding: '4px 10px 6px', minHeight: 96 }}>
        <div style={{ flex: 1, display: 'flex', justifyContent: leftHanded ? 'flex-end' : 'flex-start', alignItems: 'center', opacity: 0.35, fontSize: 30, pointerEvents: 'none' }}>
          <div style={{ width: 70, height: 70, borderRadius: '50%', border: '3px dashed #3b2a20', display: 'grid', placeItems: 'center' }}>🕹️</div>
        </div>
        {swapBtn}
        <div style={{ display: 'flex', flexDirection: leftHanded ? 'row-reverse' : 'row', gap: 10, alignItems: 'center', marginLeft: 8, marginRight: 8 }}>
          {workBtn}
          {grabBtn}
        </div>
      </div>
      {/* The floating joystick (moved by the engine, not React). */}
      <div ref={baseRef} style={{ display: 'none', position: 'absolute', left: -c.joystickRadius, top: -c.joystickRadius, width: c.joystickRadius * 2, height: c.joystickRadius * 2, borderRadius: '50%', border: '3px solid rgba(59,42,32,0.5)', background: 'rgba(255,255,255,0.35)', pointerEvents: 'none', zIndex: 20 }} />
      <div ref={knobRef} style={{ display: 'none', position: 'absolute', left: -22, top: -22, width: 44, height: 44, borderRadius: '50%', background: 'rgba(59,42,32,0.55)', border: '3px solid #fff', pointerEvents: 'none', zIndex: 21 }} />
      {p.overlay}
    </div>
  );
}
