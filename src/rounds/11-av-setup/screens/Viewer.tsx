// The remote-desktop viewer: a thin bar ("CBM-AV-LAPTOP · Remote session",
// a green "connected" dot, zoom - / 100% / +) and the laptop screen at its
// real fixed size (content.vm). On a phone the screen is bigger than the
// phone, so you drag (normal scrolling, both directions) to look around.
// A drag scrolls; a tap clicks. When the computer moves (desktop → browser →
// meeting), a menu opens or a hint glows, the view slides to show it.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import type { AvContent } from '../content';
import { Cursor } from './icons';

type Zoom = number | 'fit';

export function Viewer({ c, focusKey, sheetKey, glowKey, onTap, overlay, children }: {
  c: AvContent;
  focusKey: string;   // changes when the computer moves somewhere new
  sheetKey: string;   // changes when a private menu opens ('' = none)
  glowKey: string;    // changes when a hint starts glowing ('' = none)
  onTap: (x: number, y: number) => void; // where I clicked, 0-1 on the screen
  overlay?: ReactNode; // shown over the viewer (toasts), not inside the laptop
  children: ReactNode;
}) {
  const W = c.vm.width, H = c.vm.height;
  const panRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState<Zoom>(c.vm.startZoom);
  const [fitScale, setFitScale] = useState(0.3);
  const [moved, setMoved] = useState(false); // hide the "drag to look around" tip after the first drag

  // How small the screen must be to fit the viewer.
  useEffect(() => {
    const el = panRef.current;
    if (!el) return;
    const measure = () => setFitScale(Math.min(el.clientWidth / W, el.clientHeight / H) || 0.3);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [W, H]);
  const s = zoom === 'fit' ? fitScale : zoom;

  // Zooming keeps the middle of the view in the middle.
  const keep = useRef<{ x: number; y: number } | null>(null);
  const changeZoom = (z: Zoom) => {
    const el = panRef.current;
    if (el) keep.current = { x: (el.scrollLeft + el.clientWidth / 2) / s, y: (el.scrollTop + el.clientHeight / 2) / s };
    setZoom(z);
  };
  useLayoutEffect(() => {
    const el = panRef.current, k = keep.current;
    if (!el || !k) return;
    keep.current = null;
    el.scrollLeft = k.x * s - el.clientWidth / 2;
    el.scrollTop = k.y * s - el.clientHeight / 2;
  }, [s]);
  const steps = c.vm.zoomSteps;
  const zoomOut = () => {
    const smaller = steps.filter((z) => z < s - 0.001);
    changeZoom(smaller.length && smaller[smaller.length - 1] > fitScale ? smaller[smaller.length - 1] : 'fit');
  };
  const zoomIn = () => {
    const bigger = steps.find((z) => z > s + 0.001);
    if (bigger) changeZoom(bigger);
  };

  // Slide the view so an element is visible ("from the top-left" or "as little as possible").
  const reveal = (el: Element, fromCorner: boolean) => {
    const pan = panRef.current;
    if (!pan) return;
    const r = el.getBoundingClientRect(), pr = pan.getBoundingClientRect();
    const x = r.left - pr.left + pan.scrollLeft, y = r.top - pr.top + pan.scrollTop;
    const m = 12;
    let left = fromCorner ? 0 : pan.scrollLeft, top = fromCorner ? 0 : pan.scrollTop;
    if (x < left || r.width + 2 * m > pan.clientWidth) left = x - m;
    else if (x + r.width > left + pan.clientWidth) left = x + r.width - pan.clientWidth + m;
    if (y < top || r.height + 2 * m > pan.clientHeight) top = y - m;
    else if (y + r.height > top + pan.clientHeight) top = y + r.height - pan.clientHeight + m;
    pan.scrollTo({ left, top, behavior: 'smooth' });
  };
  const later = (f: () => void) => { const id = requestAnimationFrame(() => requestAnimationFrame(f)); return () => cancelAnimationFrame(id); };
  useEffect(() => later(() => {
    const el = screenRef.current?.querySelector('[data-focus]');
    if (el) reveal(el, true);
    else panRef.current?.scrollTo({ left: 0, top: 0, behavior: 'smooth' });
  }), [focusKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!sheetKey) return;
    return later(() => {
      const all = screenRef.current?.querySelectorAll('[data-sheet]');
      if (all && all.length) reveal(all[all.length - 1], false);
    });
  }, [sheetKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!glowKey) return;
    return later(() => {
      const el = screenRef.current?.querySelector('.av-glow');
      if (el) reveal(el, false);
    });
  }, [glowKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // A click (not a drag) on the screen: tell my teammates where.
  const onClickCapture = (e: MouseEvent) => {
    const r = screenRef.current?.getBoundingClientRect();
    if (r && r.width > 0) onTap((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
  };

  const v = c.vm;
  return (
    <div className="av-viewer">
      <div className="av-vbar">
        <span className="dot" aria-label={v.connected} />
        <span className="name">{v.machine} <small>· {v.sessionLabel}</small></span>
        <button onClick={zoomOut} aria-label={v.zoomOut}>−</button>
        <button className="zl" onClick={() => changeZoom(zoom === 'fit' ? 1 : 'fit')} aria-label={v.zoomToggle}>{zoom === 'fit' ? v.fitLabel : `${Math.round(s * 100)}%`}</button>
        <button onClick={zoomIn} aria-label={v.zoomIn} disabled={s >= steps[steps.length - 1] - 0.001}>+</button>
      </div>
      <div className="av-pan" ref={panRef} onScroll={() => { if (!moved) setMoved(true); }}>
        <div className="av-sizer" style={{ width: W * s, height: H * s }}>
          <div className="av-screen" ref={screenRef} onClickCapture={onClickCapture} style={{ width: W, height: H, transform: `scale(${s})` }}>
            {children}
          </div>
        </div>
      </div>
      {!moved && s > fitScale + 0.001 && (
        <div style={{ position: 'absolute', left: '50%', bottom: 10, transform: 'translateX(-50%)', zIndex: 30, pointerEvents: 'none', background: 'rgba(0,0,0,0.75)', color: '#fff', padding: '6px 14px', borderRadius: 999, fontSize: 16, whiteSpace: 'nowrap', fontWeight: 700 }}>
          👆 {v.panHint}
        </div>
      )}
      {overlay}
    </div>
  );
}

/** A teammate's click: their mouse pointer with a name tag, fading out. */
export function RemoteCursor({ name, x, y, color }: { name: string; x: number; y: number; color: string }) {
  return (
    <div className="av-cursor" style={{ left: x, top: y, '--cc': color } as CSSProperties}>
      <Cursor color={color} />
      <div className="tag" style={{ background: color }}>{name}</div>
    </div>
  );
}
