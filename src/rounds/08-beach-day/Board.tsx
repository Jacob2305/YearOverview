// One cooler on screen: the grid, the placed snacks and the tray under it.
// With `onChange` it can be played (drag = pack, tap = turn); without it, it
// only shows a teammate's cooler (spectating).
import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import type { BeachDayContent } from './content';
import { dims, flipOnce, rotated, turnOnce, type Piece } from './logic';

// ---------- tray layout: pick the biggest tray cell size that fits ----------
const SLOT_PAD = 10;
const SLOT_GAP = 8;
const TRAY_HINT_H = 28;
const BUTTONS_H = 58; // the Turn / Flip buttons under the hint (only on your own cooler)
const GRID_TOP = 10;
const slotSize = (p: Piece, tc: number) => {
  const d = dims(p.base);
  return Math.max(52, Math.max(d.w, d.h) * tc + SLOT_PAD * 2); // square: turning never reflows
};
/** Height of the tray (all rows of slots) at tray cell size `tc`. */
function trayHeight(pieces: Piece[], tc: number, width: number) {
  let x = 0, rowH = 0, y = 0;
  for (const p of pieces) {
    const s = slotSize(p, tc);
    if (x > 0 && x + s > width) { y += rowH + SLOT_GAP; x = 0; rowH = 0; }
    x += s + SLOT_GAP;
    rowH = Math.max(rowH, s);
  }
  return y + rowH;
}

export function CoolerBoard({ content, rows, cols, pieces, onChange, locked, hint }: {
  content: BeachDayContent; rows: number; cols: number; pieces: Piece[];
  onChange?: (next: Piece[]) => void; // undefined = look only (a teammate's cooler)
  locked?: boolean;
  hint?: string; // line above the tray
}) {
  const readOnly = !onChange;
  const hintH = readOnly ? TRAY_HINT_H : TRAY_HINT_H + BUTTONS_H; // hint line (+ buttons) above the tray
  // ---- measure the play area ----
  const areaRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 375, h: 500 });
  useEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth || 375, h: el.clientHeight || 500 });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // ---- layout: grid cell size + tray cell size ----
  const shapeKey = pieces.map((p) => p.base.length).join(',');
  const layout = useMemo(() => {
    const W = size.w, H = size.h;
    let best = { cell: 30, tc: 14 };
    for (let cell = Math.min(72, Math.floor((W - 24) / cols)); cell >= 26; cell -= 2) {
      const trayH = H - GRID_TOP - rows * cell - 12 - hintH;
      let tc = Math.min(30, Math.floor(cell * 0.6));
      while (tc >= 14 && trayHeight(pieces, tc, W - 16) > trayH) tc--;
      best = { cell, tc: Math.max(14, tc) };
      if (tc >= 20 || (cell <= 44 && tc >= 14)) break;
    }
    const gridW = cols * best.cell;
    const used = GRID_TOP + rows * best.cell + 12 + hintH + trayHeight(pieces, best.tc, W - 16);
    const top = GRID_TOP + Math.max(0, Math.round((H - used) * 0.3));
    return { ...best, gridLeft: Math.round((W - gridW) / 2), gridTop: top, trayTop: top + rows * best.cell + 12 };
  }, [size, rows, cols, shapeKey, hintH]); // eslint-disable-line react-hooks/exhaustive-deps
  const { cell, tc, gridLeft, gridTop, trayTop } = layout;
  const lift = Math.round(cell * 0.7); // dragged piece floats above the finger

  // ---- placement rules ----
  const fits = (list: Piece[], id: number, rot: number, r: number, c: number) => {
    const taken = new Set<string>();
    for (const p of list) if (p.at && p.id !== id) for (const [pr, pc] of rotated(p.base, p.rot)) taken.add(`${pr + p.at.r},${pc + p.at.c}`);
    const me = list.find((p) => p.id === id)!;
    return rotated(me.base, rot).every(([pr, pc]) => {
      const rr = pr + r, cc = pc + c;
      return rr >= 0 && cc >= 0 && rr < rows && cc < cols && !taken.has(`${rr},${cc}`);
    });
  };

  // ---- drag / tap ----
  interface Drag {
    pointerId: number; id: number; from: 'tray' | 'grid';
    sx: number; sy: number; x: number; y: number; // start / finger now (area coords)
    offX: number; offY: number; // where the finger grabbed the piece, in cells
    moved: boolean;
  }
  const drag = useRef<Drag | null>(null);
  const [, setTick] = useState(0);
  const noInput = readOnly || !!locked;
  useEffect(() => {
    if (noInput) { drag.current = null; setTick((n) => n + 1); }
  }, [noInput]);

  const local = (e: PointerEvent) => {
    const rect = areaRef.current!.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  /** Where the dragged piece would land: top-left cell + validity. */
  const target = (d: Drag) => {
    const p = pieces.find((q) => q.id === d.id)!;
    const left = d.x - d.offX * cell, top = d.y - d.offY * cell - lift;
    const r = Math.round((top - gridTop) / cell), c = Math.round((left - gridLeft) / cell);
    const { w, h } = dims(rotated(p.base, p.rot));
    const cx = left + (w * cell) / 2, cy = top + (h * cell) / 2;
    const over = cx > gridLeft - cell * 0.5 && cx < gridLeft + cols * cell + cell * 0.5 && cy > gridTop - cell * 0.5 && cy < gridTop + rows * cell + cell * 0.5;
    return { p, r, c, left, top, over, ok: over && fits(pieces, p.id, p.rot, r, c) };
  };

  const pressHandlers = (id: number, from: 'tray' | 'grid', grab: (e: PointerEvent<HTMLDivElement>) => { offX: number; offY: number }) => (noInput ? undefined : {
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
      if (noInput || drag.current) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      const { x, y } = local(e);
      drag.current = { pointerId: e.pointerId, id, from, sx: x, sy: y, x, y, ...grab(e), moved: false };
      setSel(id); // the Turn / Flip buttons act on the last snack you touched
    },
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => {
      const d = drag.current;
      if (!d || d.pointerId !== e.pointerId) return;
      const { x, y } = local(e);
      d.x = x; d.y = y;
      if (!d.moved && Math.hypot(x - d.sx, y - d.sy) > 8) d.moved = true;
      if (d.moved) setTick((n) => n + 1);
    },
    onPointerUp: (e: PointerEvent<HTMLDivElement>) => {
      const d = drag.current;
      if (!d || d.pointerId !== e.pointerId) return;
      drag.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
      if (noInput || !onChange) return;
      if (!d.moved) {
        reorient(d.id, turnOnce); // tap = turn 90°
        return;
      }
      const t = target(d);
      if (t.ok) onChange(pieces.map((q) => (q.id === d.id ? { ...q, at: { r: t.r, c: t.c } } : q)));
      else if (d.from === 'grid' && !t.over) onChange(pieces.map((q) => (q.id === d.id ? { ...q, at: null } : q))); // dragged off = remove
      else setTick((n) => n + 1); // invalid: snaps back
    },
    onPointerCancel: (e: PointerEvent<HTMLDivElement>) => {
      if (drag.current?.pointerId === e.pointerId) drag.current = null;
      setTick((n) => n + 1);
    },
  });

  // ---- turn / flip (tap, or the buttons) ----
  const [sel, setSel] = useState<number | null>(null);
  const [turnedOnce, setTurnedOnce] = useState(false); // hide the "tap to turn" reminders after the first turn
  const selPiece = sel == null ? undefined : pieces.find((p) => p.id === sel);
  /** Turn or flip a snack. A placed one stays put if it still fits, else goes back to the tray. */
  const reorient = (id: number, change: (rot: number) => number) => {
    if (noInput || !onChange) return;
    const p = pieces.find((q) => q.id === id);
    if (!p) return;
    const rot = change(p.rot);
    const at = p.at && fits(pieces, p.id, rot, p.at.r, p.at.c) ? p.at : null;
    setSel(id);
    setTurnedOnce(true);
    onChange(pieces.map((q) => (q.id === p.id ? { ...q, rot, at } : q)));
  };

  const d = drag.current && drag.current.moved ? drag.current : null;
  const dt = d ? target(d) : null;

  // Tray slots, laid out like flex-wrap (computed so the slots never jump).
  const traySlots: { p: Piece; x: number; y: number; s: number }[] = [];
  {
    let x = 0, y = 0, rowH = 0;
    const W = size.w - 16;
    const rowsOf: (typeof traySlots)[] = [[]];
    for (const p of pieces) {
      const s = slotSize(p, tc);
      if (x > 0 && x + s > W) { y += rowH + SLOT_GAP; x = 0; rowH = 0; rowsOf.push([]); }
      rowsOf[rowsOf.length - 1].push({ p, x, y, s });
      x += s + SLOT_GAP;
      rowH = Math.max(rowH, s);
    }
    for (const row of rowsOf) {
      const last = row[row.length - 1];
      const shift = last ? (W - (last.x + last.s)) / 2 : 0;
      for (const slot of row) traySlots.push({ ...slot, x: slot.x + 8 + shift, y: slot.y + trayTop + hintH });
    }
  }

  return (
    <div ref={areaRef} style={{ position: 'absolute', inset: 0, touchAction: 'none' }}>
      <div style={{ ...styles.cooler, left: gridLeft - 8, top: gridTop - 2, width: cols * cell + 16, height: rows * cell + 12 }} />
      {Array.from({ length: rows * cols }, (_, i) => (
        <div key={i} style={{ ...styles.slotCell, width: cell, height: cell, transform: `translate(${gridLeft + (i % cols) * cell}px, ${gridTop + Math.floor(i / cols) * cell}px)` }} />
      ))}

      {/* Ghost of where the dragged piece will land */}
      {dt && dt.ok && rotated(dt.p.base, dt.p.rot).map(([r, c], i) => (
        <div key={`g${i}`} style={{ ...styles.ghost, width: cell, height: cell, transform: `translate(${gridLeft + (c + dt.c) * cell}px, ${gridTop + (r + dt.r) * cell}px)` }}>✓</div>
      ))}

      {/* Placed pieces: each cell is its own touch target (bounding boxes overlap) */}
      {pieces.map((p) => {
        if (!p.at) return null;
        const at = p.at;
        const handlers = pressHandlers(p.id, 'grid', (e) => {
          const { x, y } = local(e);
          return { offX: (x - (gridLeft + at.c * cell)) / cell, offY: (y - (gridTop + at.r * cell)) / cell };
        });
        return <PieceView key={p.id} piece={p} look={content.pieces[p.look]} size={cell} x={gridLeft + at.c * cell} y={gridTop + at.r * cell} faded={d?.id === p.id} selected={!readOnly && sel === p.id} cellHandlers={handlers} />;
      })}

      {/* Tray */}
      {readOnly
        ? <div style={{ ...styles.trayHint, top: trayTop }}>{hint ?? content.trayHint}</div>
        : (
          <div style={{ ...styles.trayHint, top: trayTop, opacity: 1 }}>
            <span style={{ ...styles.tapPill, animation: turnedOnce ? undefined : 'bounce 0.6s ease-in-out infinite alternate' }}>{hint ?? content.trayHint}</span>
          </div>
        )}
      {!readOnly && (
        <div style={{ ...styles.buttons, top: trayTop + TRAY_HINT_H }}>
          <button className="secondary small" style={styles.turnBtn} disabled={!selPiece || noInput} onClick={() => sel != null && reorient(sel, turnOnce)}>
            {content.turnText}
          </button>
          <button className="secondary small" style={styles.turnBtn} disabled={!selPiece || noInput} onClick={() => sel != null && reorient(sel, flipOnce)}>
            {content.flipText}
          </button>
        </div>
      )}
      {traySlots.map(({ p, x, y, s }) => {
        const shape = rotated(p.base, p.rot);
        const { w, h } = dims(shape);
        const px = x + (s - w * tc) / 2, py = y + (s - h * tc) / 2; // piece box inside the slot
        const handlers = pressHandlers(p.id, 'tray', (e) => {
          const { x: fx, y: fy } = local(e);
          const clamp = (v: number, max: number) => Math.max(0.2, Math.min(max - 0.2, v));
          return { offX: clamp((fx - px) / tc, w), offY: clamp((fy - py) / tc, h) };
        });
        return (
          <div key={p.id}>
            <div
              {...(p.at || !handlers ? {} : handlers)}
              style={{
                ...styles.traySlot, width: s, height: s, transform: `translate(${x}px, ${y}px)`,
                borderStyle: p.at ? 'dashed' : 'solid',
                background: p.at ? 'transparent' : 'rgba(255,255,255,0.75)',
                ...(!readOnly && sel === p.id && !p.at ? styles.traySlotSel : null),
                pointerEvents: p.at || !handlers ? 'none' : 'auto',
                cursor: handlers ? 'grab' : 'default',
              }}
            >
              {p.at && <span style={{ fontSize: 18, opacity: 0.5 }}>✓</span>}
              {!p.at && !readOnly && !turnedOnce && <span aria-hidden style={styles.turnBadge}>{content.turnBadge}</span>}
            </div>
            {!p.at && <PieceView piece={p} look={content.pieces[p.look]} size={tc} x={px} y={py} faded={d?.id === p.id} />}
          </div>
        );
      })}

      {/* The piece following the finger */}
      {d && dt && (
        <>
          <PieceView piece={dt.p} look={content.pieces[dt.p.look]} size={cell} x={dt.left} y={dt.top} lifted bad={dt.over && !dt.ok} />
          {dt.over && !dt.ok && <div style={{ ...styles.badMark, transform: `translate(${dt.left - 14}px, ${dt.top - 14}px)` }}>✗</div>}
          {!dt.over && d.from === 'grid' && (
            <div style={{ ...styles.badMark, background: 'var(--card)', color: 'var(--ink)', transform: `translate(${dt.left - 14}px, ${dt.top - 14}px)` }}>↩</div>
          )}
        </>
      )}
    </div>
  );
}

// ---------- one piece drawn as cells with outer outline, pattern and emoji ----------
type Look = BeachDayContent['pieces'][number];

function patternCss(look: Look, size: number): CSSProperties {
  const light = 'rgba(255,255,255,0.55)';
  const dark = 'rgba(43,33,24,0.18)';
  const u = Math.max(4, Math.round(size / 7));
  switch (look.pattern) {
    case 'stripes': return { backgroundImage: `repeating-linear-gradient(45deg, ${light} 0 ${u}px, transparent ${u}px ${u * 2}px)` };
    case 'diag': return { backgroundImage: `repeating-linear-gradient(-45deg, ${dark} 0 ${u / 2}px, transparent ${u / 2}px ${u * 2}px)` };
    case 'dots': return { backgroundImage: `radial-gradient(circle, ${light} 0 ${u * 0.45}px, transparent ${u * 0.5}px)`, backgroundSize: `${u * 2}px ${u * 2}px` };
    case 'checks': return { backgroundImage: `conic-gradient(${dark} 25%, transparent 0 50%, ${dark} 0 75%, transparent 0)`, backgroundSize: `${u * 2}px ${u * 2}px` };
    case 'hlines': return { backgroundImage: `repeating-linear-gradient(0deg, ${dark} 0 2px, transparent 2px ${u * 1.5}px)` };
    case 'vlines': return { backgroundImage: `repeating-linear-gradient(90deg, ${dark} 0 2px, transparent 2px ${u * 1.5}px)` };
    case 'grid': return { backgroundImage: `linear-gradient(${dark} 2px, transparent 2px), linear-gradient(90deg, ${dark} 2px, transparent 2px)`, backgroundSize: `${u * 1.6}px ${u * 1.6}px` };
    default: return {};
  }
}

function PieceView({ piece, look, size, x, y, faded, lifted, bad, selected, cellHandlers }: {
  piece: Piece; look: Look; size: number; x: number; y: number;
  faded?: boolean; lifted?: boolean; bad?: boolean; selected?: boolean;
  cellHandlers?: Record<string, (e: PointerEvent<HTMLDivElement>) => void>;
}) {
  const cells = rotated(piece.base, piece.rot);
  const has = new Set(cells.map(([r, c]) => `${r},${c}`));
  const bw = Math.max(2, Math.round(size / 16));
  const border = `${look.outline === 'double' ? bw + 2 : bw}px ${look.outline} ${bad ? 'var(--bad)' : 'var(--ink)'}`;
  const pattern = patternCss(look, size);
  return (
    <div
      style={{
        position: 'absolute', left: 0, top: 0,
        transform: `translate(${x}px, ${y}px)${lifted ? ' scale(1.04)' : ''}`,
        opacity: faded ? 0.3 : bad ? 0.8 : 1,
        filter: lifted ? 'drop-shadow(0 8px 6px rgba(0,0,0,0.3))' : selected ? 'drop-shadow(0 0 0 #fff) drop-shadow(0 0 5px var(--sun)) drop-shadow(0 0 2px var(--ink))' : undefined,
        zIndex: lifted ? 5 : 1, pointerEvents: 'none', willChange: lifted ? 'transform' : undefined,
      }}
      aria-label={look.label}
    >
      {cells.map(([r, c], i) => (
        <div
          key={i}
          {...(cellHandlers ?? {})}
          style={{
            position: 'absolute', left: c * size, top: r * size, width: size, height: size,
            background: look.color, ...pattern,
            // outline only on the piece's outer edges
            borderTop: has.has(`${r - 1},${c}`) ? 'none' : border,
            borderBottom: has.has(`${r + 1},${c}`) ? 'none' : border,
            borderLeft: has.has(`${r},${c - 1}`) ? 'none' : border,
            borderRight: has.has(`${r},${c + 1}`) ? 'none' : border,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: size * 0.6, lineHeight: 1,
            pointerEvents: cellHandlers ? 'auto' : 'none', touchAction: 'none', cursor: cellHandlers ? 'grab' : undefined,
          }}
        >
          {i === 0 ? look.emoji : null}
        </div>
      ))}
    </div>
  );
}

const styles: Record<string, CSSProperties> = {
  cooler: { position: 'absolute', background: 'var(--sky)', border: '4px solid var(--ink)', borderRadius: 14, boxShadow: '0 5px 0 var(--ink)' },
  slotCell: { position: 'absolute', left: 0, top: 0, background: '#e9f6ff', border: '1px dashed rgba(43,33,24,0.35)' },
  ghost: {
    position: 'absolute', left: 0, top: 0, background: 'rgba(42,157,75,0.25)', border: '3px solid var(--good)', color: 'var(--good)',
    fontWeight: 900, fontSize: 20, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2, pointerEvents: 'none',
  },
  trayHint: { position: 'absolute', left: 0, right: 0, height: TRAY_HINT_H, textAlign: 'center', fontSize: 16, fontWeight: 800, color: 'var(--ink)', opacity: 0.7 },
  buttons: { position: 'absolute', left: 0, right: 0, height: BUTTONS_H, display: 'flex', justifyContent: 'center', alignItems: 'flex-start', gap: 10 },
  tapPill: { display: 'inline-block', background: 'var(--sun)', border: '3px solid var(--ink)', borderRadius: 99, padding: '0 12px', fontSize: 16, fontWeight: 900, lineHeight: '22px' },
  turnBadge: {
    position: 'absolute', right: -8, top: -8, width: 26, height: 26, borderRadius: '50%', background: 'var(--sun)', border: '2px solid var(--ink)',
    fontSize: 16, fontWeight: 900, lineHeight: '22px', textAlign: 'center', color: 'var(--ink)', zIndex: 3, pointerEvents: 'none',
  },
  turnBtn: { minHeight: 48, minWidth: 120, fontSize: 18, fontWeight: 900 },
  traySlotSel: { borderWidth: 4, borderStyle: 'solid', borderColor: 'var(--ink)', background: '#fff3b0', boxShadow: '0 0 0 3px var(--sun)' },
  traySlot: {
    position: 'absolute', left: 0, top: 0, borderWidth: 2, borderStyle: 'solid', borderColor: 'rgba(43,33,24,0.3)', borderRadius: 12,
    display: 'flex', alignItems: 'center', justifyContent: 'center', touchAction: 'none',
  },
  badMark: {
    position: 'absolute', left: 0, top: 0, width: 30, height: 30, borderRadius: '50%', background: 'var(--bad)', color: '#fff',
    border: '3px solid var(--ink)', fontWeight: 900, fontSize: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 6, pointerEvents: 'none',
  },
};
