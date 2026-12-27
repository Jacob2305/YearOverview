// Full-screen photo viewer, like a phone's photo roll.
// - Swipe sideways: the next / previous picture slides in under your finger.
// - Pinch to zoom where your fingers are; double-tap to zoom in on that spot (again = back).
// - Drag a zoomed picture to look around (it stops at the picture's edges).
// - Swipe down to close; one tap hides / shows the buttons.
// - Laptops: mouse wheel zooms at the pointer, double-click zooms, ◀ ▶ / arrow keys, Esc closes.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const MAX_ZOOM = 5;
const TAP_ZOOM = 2.5;
const GAP = 24; // px between pictures while sliding

type View = { z: number; x: number; y: number };
type Gesture =
  | { kind: 'one'; sx: number; sy: number; view: View; t: number; mode: 'none' | 'pan' | 'slide' | 'close' }
  | { kind: 'pinch'; dist: number; mx: number; my: number; view: View };

const clampN = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function PhotoViewer({ photos, start, onClose }: { photos: string[]; start: number; onClose: () => void }) {
  const [at, setAt] = useState(start);
  const [view, setView] = useState<View>({ z: 1, x: 0, y: 0 });
  const [slideX, setSlideX] = useState(0);   // sideways drag between pictures
  const [closeY, setCloseY] = useState(0);   // downward drag to close
  const [live, setLive] = useState(false);   // finger down: no transition
  const [chrome, setChrome] = useState(true); // buttons shown
  const [, setSizes] = useState(0);          // re-render once a picture's size is known
  const box = useRef<HTMLDivElement>(null);
  const natural = useRef(new Map<string, { w: number; h: number }>());
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<Gesture | null>(null);
  const lastTap = useRef<{ t: number; x: number; y: number } | null>(null);
  const tapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const many = photos.length > 1;

  // No page scrolling behind the viewer.
  useEffect(() => {
    const old = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = old; if (tapTimer.current) clearTimeout(tapTimer.current); };
  }, []);

  /** Screen size and the picture's on-screen size at zoom 1 (fitted, whole picture shown). */
  const sizes = () => {
    const W = box.current?.clientWidth ?? window.innerWidth;
    const H = box.current?.clientHeight ?? window.innerHeight;
    const n = natural.current.get(photos[at]);
    const s = n ? Math.min(W / n.w, H / n.h) : 1;
    return { W, H, w: n ? n.w * s : W, h: n ? n.h * s : H };
  };
  /** Keep a zoomed picture covering the screen (no panning off into the black). */
  const clampView = (v: View): View => {
    const { W, H, w, h } = sizes();
    const z = clampN(v.z, 1, MAX_ZOOM);
    const mx = Math.max(0, (z * w - W) / 2);
    const my = Math.max(0, (z * h - H) / 2);
    return { z, x: clampN(v.x, -mx, mx), y: clampN(v.y, -my, my) };
  };
  /** Zoom to z keeping the screen point (fx, fy) (from the screen centre) still. */
  const zoomAt = (v: View, z: number, fx: number, fy: number): View => {
    const k = z / v.z;
    return { z, x: fx - k * (fx - v.x), y: fy - k * (fy - v.y) };
  };
  const fromCentre = (cx: number, cy: number) => {
    const r = box.current?.getBoundingClientRect();
    return r ? { fx: cx - r.left - r.width / 2, fy: cy - r.top - r.height / 2 } : { fx: 0, fy: 0 };
  };

  const go = (d: number) => {
    if (!many) return;
    const { W } = sizes();
    setLive(false);
    setSlideX(-d * (W + GAP)); // slide the next picture in…
    setTimeout(() => {         // …then swap it in place with no animation
      setLive(true);
      setAt((n) => (n + d + photos.length) % photos.length);
      setView({ z: 1, x: 0, y: 0 });
      setSlideX(0);
      requestAnimationFrame(() => setLive(false));
    }, 220);
  };
  const zoomBy = (f: number) => setView((v) => clampView(zoomAt(v, clampN(v.z * f, 1, MAX_ZOOM), 0, 0)));

  // Keys win over the host slideshow's own arrow keys while the viewer is open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const keys: Record<string, () => void> = { Escape: onClose, ArrowRight: () => go(1), ArrowLeft: () => go(-1), ' ': () => go(1), '+': () => zoomBy(1.5), '=': () => zoomBy(1.5), '-': () => zoomBy(1 / 1.5) };
      const fn = keys[e.key];
      if (!fn) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      fn();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  // Mouse wheel zooms at the pointer (needs a non-passive listener to stop the page zooming).
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const { fx, fy } = fromCentre(e.clientX, e.clientY);
      setView((v) => clampView(zoomAt(v, clampN(v.z * Math.exp(-e.deltaY * 0.0025), 1, MAX_ZOOM), fx, fy)));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  const begin = () => {
    const ps = [...pointers.current.values()];
    if (ps.length >= 2) {
      gesture.current = { kind: 'pinch', dist: Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y) || 1, mx: (ps[0].x + ps[1].x) / 2, my: (ps[0].y + ps[1].y) / 2, view };
    } else if (ps.length === 1) {
      gesture.current = { kind: 'one', sx: ps[0].x, sy: ps[0].y, view, t: Date.now(), mode: 'none' };
    } else gesture.current = null;
  };

  const onDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    if ((e.target as HTMLElement).closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    setLive(true);
    begin();
  };

  const onMove = (e: React.PointerEvent) => {
    e.stopPropagation();
    const g = gesture.current;
    if (!g || !pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const ps = [...pointers.current.values()];
    if (g.kind === 'pinch' && ps.length >= 2) {
      const dist = Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y);
      const mx = (ps[0].x + ps[1].x) / 2, my = (ps[0].y + ps[1].y) / 2;
      const z = clampN(g.view.z * dist / g.dist, 0.85, MAX_ZOOM); // a little below 1 springs back on release
      const a = fromCentre(g.mx, g.my);
      const moved = zoomAt(g.view, z, a.fx, a.fy);
      setView({ z, x: moved.x + mx - g.mx, y: moved.y + my - g.my });
      return;
    }
    if (g.kind !== 'one') return;
    const dx = e.clientX - g.sx, dy = e.clientY - g.sy;
    if (g.mode === 'none' && Math.hypot(dx, dy) > 8) {
      g.mode = g.view.z > 1.01 ? 'pan' : Math.abs(dx) > Math.abs(dy) ? (many ? 'slide' : 'none') : dy > 0 ? 'close' : 'none';
      if (g.mode === 'none') g.mode = 'pan'; // nothing to do, but it is no longer a tap
    }
    if (g.mode === 'pan' && g.view.z > 1.01) setView(clampView({ z: g.view.z, x: g.view.x + dx, y: g.view.y + dy }));
    if (g.mode === 'slide') setSlideX(dx);
    if (g.mode === 'close') setCloseY(Math.max(0, dy));
  };

  const onTap = (cx: number, cy: number) => {
    const now = Date.now();
    const prev = lastTap.current;
    if (prev && now - prev.t < 300 && Math.hypot(cx - prev.x, cy - prev.y) < 40) {
      // Double tap: zoom in on that spot, or back out.
      lastTap.current = null;
      if (tapTimer.current) clearTimeout(tapTimer.current);
      const { fx, fy } = fromCentre(cx, cy);
      setView((v) => (v.z > 1.01 ? { z: 1, x: 0, y: 0 } : clampView(zoomAt(v, TAP_ZOOM, fx, fy))));
      return;
    }
    lastTap.current = { t: now, x: cx, y: cy };
    if (tapTimer.current) clearTimeout(tapTimer.current);
    tapTimer.current = setTimeout(() => setChrome((c) => !c), 260); // single tap: hide / show the buttons
  };

  const onUp = (e: React.PointerEvent) => {
    e.stopPropagation();
    const g = gesture.current;
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.delete(e.pointerId);
    if (pointers.current.size) { begin(); return; } // one finger of a pinch lifted: carry on with the other
    gesture.current = null;
    setLive(false);
    setView((v) => clampView(v)); // spring back inside the edges / to zoom 1
    if (!g || g.kind !== 'one') return;
    const dx = e.clientX - g.sx, dy = e.clientY - g.sy;
    const fast = Date.now() - g.t < 250;
    if (g.mode === 'slide') {
      const { W } = sizes();
      if (Math.abs(dx) > W * 0.2 || (fast && Math.abs(dx) > 40)) go(dx < 0 ? 1 : -1);
      else setSlideX(0);
      return;
    }
    if (g.mode === 'close') {
      if (dy > 120 || (fast && dy > 50)) onClose();
      else setCloseY(0);
      return;
    }
    if (g.mode === 'none') onTap(e.clientX, e.clientY);
  };

  const { W } = sizes();
  const fade = 1 - Math.min(0.7, closeY / 400);
  const ease = live ? 'none' : 'transform 0.22s ease-out';
  const pic = (k: number, offset: number, current: boolean) => (
    <img
      key={`${k}-${photos[k]}`} src={photos[k]} alt="" draggable={false}
      onLoad={(e) => { natural.current.set(photos[k], { w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight }); setSizes((n) => n + 1); }}
      style={{
        position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain', userSelect: 'none', pointerEvents: 'none',
        transform: current
          ? `translate(${slideX + view.x}px, ${closeY + view.y}px) scale(${view.z * (1 - Math.min(0.25, closeY / 1600))})`
          : `translateX(${offset + slideX}px)`,
        transition: ease,
      }}
    />
  );
  const roundBtn: React.CSSProperties = { minWidth: 52, minHeight: 52, borderRadius: 99, fontSize: 24, padding: 0, background: 'rgba(255,255,255,0.9)', boxShadow: 'none' };
  const show: React.CSSProperties = { opacity: chrome && closeY === 0 ? 1 : 0, pointerEvents: chrome ? 'auto' : 'none', transition: 'opacity 0.2s' };

  return createPortal(
    <div
      role="dialog" aria-modal="true" aria-label="Photo"
      onClick={(e) => e.stopPropagation()}
      style={{ position: 'fixed', inset: 0, zIndex: 1000, background: `rgba(0, 0, 0, ${fade})`, overflow: 'hidden', animation: 'pv-in 0.2s ease-out' }}
    >
      <style>{'@keyframes pv-in { from { opacity: 0; transform: scale(0.96); } to { opacity: 1; transform: none; } }'}</style>
      <div
        ref={box}
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
        style={{ position: 'absolute', inset: 0, touchAction: 'none', cursor: view.z > 1.01 ? 'grab' : 'zoom-in' }}
      >
        {many && pic((at - 1 + photos.length) % photos.length, -(W + GAP), false)}
        {pic(at, 0, true)}
        {many && pic((at + 1) % photos.length, W + GAP, false)}
      </div>

      {/* Top: counter + close */}
      <div style={{ ...show, position: 'absolute', top: 0, left: 0, right: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: 'max(10px, env(safe-area-inset-top)) 12px 24px', background: 'linear-gradient(rgba(0,0,0,0.6), transparent)' }}>
        <span style={{ color: '#fff', fontWeight: 800, fontSize: 18 }}>{many ? `${at + 1} / ${photos.length}` : ''}</span>
        <button type="button" onClick={onClose} aria-label="Close the photo" style={{ ...roundBtn, fontWeight: 900 }}>✕</button>
      </div>

      {/* Sides: previous / next (big screens; phones can just swipe) */}
      {many && (
        <>
          <button type="button" className="secondary" onClick={() => go(-1)} aria-label="Previous photo"
            style={{ ...roundBtn, ...show, position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }}>◀</button>
          <button type="button" className="secondary" onClick={() => go(1)} aria-label="Next photo"
            style={{ ...roundBtn, ...show, position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)' }}>▶</button>
        </>
      )}

      {/* Bottom: thumbnail strip, tap one to jump to it */}
      {many && (
        <div style={{ ...show, position: 'absolute', left: 0, right: 0, bottom: 0, display: 'flex', gap: 6, justifyContent: 'center', overflowX: 'auto',
          padding: '24px 12px max(12px, env(safe-area-inset-bottom))', background: 'linear-gradient(transparent, rgba(0,0,0,0.6))' }}>
          {photos.map((src, k) => (
            <button
              key={k} type="button" aria-label={`Photo ${k + 1}`}
              onClick={() => { setAt(k); setView({ z: 1, x: 0, y: 0 }); setSlideX(0); }}
              style={{ flex: '0 0 auto', width: 52, height: 52, minHeight: 0, padding: 0, borderRadius: 8, overflow: 'hidden', boxShadow: 'none',
                border: k === at ? '3px solid #fff' : '3px solid transparent', opacity: k === at ? 1 : 0.6, background: '#222' }}
            >
              <img src={src} alt="" draggable={false} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
            </button>
          ))}
        </div>
      )}
    </div>,
    document.body,
  );
}
