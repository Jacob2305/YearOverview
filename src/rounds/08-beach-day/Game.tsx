import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import type { RoundProps } from '../types';
import type { BeachDayContent } from './content';
import { GameSurface } from '../../ui/GameSurface';
import { makeRng, type Rng } from '../../ui/rng';
import { useAnimationFrame, useFinishOnce, useProgress, useTimeUp } from '../../ui/hooks';

// ---------- shapes ----------
type Cell = [number, number]; // [row, col]

interface Piece {
  id: number;
  base: Cell[]; // shape at rotation 0, normalized to top-left = 0,0
  rot: number; // 0..3 quarter turns clockwise
  at: { r: number; c: number } | null; // top-left on the grid, or null = in the tray
  look: number; // index into content.pieces
}

/** Move a shape so its smallest row/col are 0. Keeps cell order (cell 0 carries the emoji). */
function normalize(cells: Cell[]): Cell[] {
  const minR = Math.min(...cells.map((c) => c[0]));
  const minC = Math.min(...cells.map((c) => c[1]));
  return cells.map(([r, c]) => [r - minR, c - minC] as Cell);
}

/** The shape after `rot` quarter turns clockwise. */
function rotated(base: Cell[], rot: number): Cell[] {
  let cells = base;
  for (let i = 0; i < ((rot % 4) + 4) % 4; i++) cells = normalize(cells.map(([r, c]) => [c, -r] as Cell));
  return cells;
}

function dims(cells: Cell[]) {
  return { h: Math.max(...cells.map((c) => c[0])) + 1, w: Math.max(...cells.map((c) => c[1])) + 1 };
}

// ---------- level generation (always solvable) ----------
// Cut the grid into pieces by "region growing": start at the first empty cell,
// grow a random blob of a chosen size, repeat. Tiny leftovers merge into neighbours.
// The real solution is the cut itself, so a solution always exists.
function partition(rows: number, cols: number, weights: Record<number, number>, rng: Rng): number[][] {
  const owner = new Array<number>(rows * cols).fill(-1);
  const regions: number[][] = [];
  const nbrs = (i: number) => {
    const r = Math.floor(i / cols), c = i % cols, out: number[] = [];
    if (r > 0) out.push(i - cols);
    if (r < rows - 1) out.push(i + cols);
    if (c > 0) out.push(i - 1);
    if (c < cols - 1) out.push(i + 1);
    return out;
  };
  const sizes = Object.entries(weights).map(([s, w]) => ({ s: Number(s), w }));
  const total = sizes.reduce((a, b) => a + b.w, 0);
  const pickSize = () => {
    let x = rng.next() * total;
    for (const { s, w } of sizes) if ((x -= w) < 0) return s;
    return 3;
  };

  for (let start = 0; start < rows * cols; start++) {
    if (owner[start] !== -1) continue;
    const id = regions.length, target = pickSize(), region = [start];
    owner[start] = id;
    while (region.length < target) {
      const frontier = [...new Set(region.flatMap(nbrs))].filter((n) => owner[n] === -1);
      if (frontier.length === 0) break;
      const n = rng.pick(frontier);
      owner[n] = id;
      region.push(n);
    }
    regions.push(region);
  }

  // Merge 1-2 cell regions into the smallest neighbour that keeps size <= 5.
  let changed = true;
  while (changed) {
    changed = false;
    for (let id = 0; id < regions.length; id++) {
      const reg = regions[id];
      if (reg.length === 0 || reg.length > 2) continue;
      const touching = [...new Set(reg.flatMap(nbrs).map((n) => owner[n]))].filter(
        (o) => o !== id && regions[o].length + reg.length <= 5,
      );
      if (touching.length === 0) continue;
      touching.sort((a, b) => regions[a].length - regions[b].length);
      const into = touching[0];
      for (const cell of reg) owner[cell] = into;
      regions[into].push(...reg);
      regions[id] = [];
      changed = true;
    }
  }
  return regions.filter((r) => r.length > 0);
}

/** Self-check: every cell in exactly one piece, pieces 1-5 cells and connected, few singles. */
function isGoodPartition(regions: number[][], rows: number, cols: number, maxSingles: number) {
  const seen = new Array<number>(rows * cols).fill(0);
  for (const reg of regions) {
    if (reg.length < 1 || reg.length > 5) return false;
    for (const i of reg) seen[i]++;
    // connected? flood fill inside the region
    const set = new Set(reg), stack = [reg[0]], got = new Set([reg[0]]);
    while (stack.length) {
      const i = stack.pop()!;
      const r = Math.floor(i / cols), c = i % cols;
      const cand = [r > 0 ? i - cols : -1, r < rows - 1 ? i + cols : -1, c > 0 ? i - 1 : -1, c < cols - 1 ? i + 1 : -1];
      for (const n of cand) {
        if (n >= 0 && set.has(n) && !got.has(n)) {
          got.add(n);
          stack.push(n);
        }
      }
    }
    if (got.size !== reg.length) return false;
  }
  if (seen.some((n) => n !== 1)) return false;
  return regions.filter((r) => r.length === 1).length <= maxSingles;
}

function makeLevel(content: BeachDayContent, seed: string, levelIdx: number): Piece[] {
  const { rows, cols } = content.levels[levelIdx];
  let s = `${seed}:beach:${levelIdx}`;
  let regions: number[][] = [];
  // Re-roll deterministically (seed + "!") until the self-check passes.
  for (let tries = 0; tries < 50; tries++) {
    regions = partition(rows, cols, content.pieceSizeWeights, makeRng(s));
    if (isGoodPartition(regions, rows, cols, content.maxSingleCellPieces)) break;
    s += '!';
  }
  const rng = makeRng(s + ':deal');
  const looks = rng.shuffle(content.pieces.map((_, i) => i));
  return rng.shuffle(regions).map((reg, i) => ({
    id: i,
    base: normalize(reg.map((cell) => [Math.floor(cell / cols), cell % cols] as Cell)),
    rot: rng.int(0, 3),
    at: null,
    look: looks[i % looks.length],
  }));
}

// ---------- tray layout: pick the biggest tray cell size that fits ----------
const SLOT_PAD = 10;
const SLOT_GAP = 8;
const slotSize = (p: Piece, tc: number) => {
  const d = dims(p.base);
  return Math.max(52, Math.max(d.w, d.h) * tc + SLOT_PAD * 2); // square: turning never reflows
};
function trayFits(pieces: Piece[], tc: number, width: number, height: number) {
  let x = 0, rowH = 0, y = 0;
  for (const p of pieces) {
    const s = slotSize(p, tc);
    if (x > 0 && x + s > width) {
      y += rowH + SLOT_GAP; // wrap to next row
      x = 0;
      rowH = 0;
    }
    x += s + SLOT_GAP;
    rowH = Math.max(rowH, s);
  }
  return y + rowH <= height;
}

const HUD_H = 84;
const TRAY_HINT_H = 28;
const GRID_TOP = 6;

export function Game({ content, seed, durationMs, timeLeftMs, paused, onProgress, onFinish }: RoundProps<BeachDayContent>) {
  // ---- measure the play area ----
  const areaRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 375, h: 600 });
  useEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth || 375, h: el.clientHeight || 600 });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const [levelIdx, setLevelIdx] = useState(0);
  const [pieces, setPieces] = useState<Piece[]>(() => makeLevel(content, seed, 0));
  const [celebrating, setCelebrating] = useState(false);
  const [finished, setFinished] = useState(false);
  const celebrateT = useRef(0);

  const { finish } = useFinishOnce(onFinish);
  const reportProgress = useProgress(onProgress);

  const level = content.levels[levelIdx];
  const { rows, cols } = level;

  // ---- scoring ----
  const totalCells = content.levels.reduce((a, l) => a + l.rows * l.cols, 0);
  const completedCells = content.levels.slice(0, levelIdx).reduce((a, l) => a + l.rows * l.cols, 0);
  const filledCells = pieces.reduce((a, p) => a + (p.at ? p.base.length : 0), 0);
  const score = Math.round((100 * (completedCells + filledCells)) / Math.max(1, totalCells));
  const coolersDone = levelIdx + (filledCells === rows * cols ? 1 : 0);
  const detail = `${coolersDone} of ${content.levels.length} coolers packed`;
  useEffect(() => reportProgress(score), [score]); // eslint-disable-line react-hooks/exhaustive-deps

  useTimeUp(timeLeftMs, () => {
    setFinished(true);
    drag.current = null;
    finish({ score, detail });
  });

  // ---- layout: grid cell size + tray cell size ----
  const layout = useMemo(() => {
    const W = size.w, H = size.h;
    let best = { cell: 30, tc: 14 };
    for (let cell = Math.min(72, Math.floor((W - 24) / cols)); cell >= 30; cell -= 2) {
      const trayH = H - GRID_TOP - rows * cell - 12 - TRAY_HINT_H;
      let tc = Math.min(30, Math.floor(cell * 0.6));
      while (tc >= 14 && !trayFits(pieces, tc, W - 16, trayH)) tc--;
      best = { cell, tc: Math.max(14, tc) };
      if (tc >= 20 || (cell <= 44 && tc >= 14)) break;
    }
    const gridW = cols * best.cell;
    return { ...best, gridLeft: Math.round((W - gridW) / 2), gridTop: GRID_TOP, trayTop: GRID_TOP + rows * best.cell + 12 };
    // pieces only matter for their shapes, which change with the level
  }, [size, rows, cols, levelIdx]); // eslint-disable-line react-hooks/exhaustive-deps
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

  const commit = (next: Piece[]) => {
    setPieces(next);
    if (next.every((p) => p.at)) {
      // Cooler full!
      if (levelIdx === content.levels.length - 1) {
        setFinished(true);
        finish({ score: 100, detail: `${content.levels.length} of ${content.levels.length} coolers packed` });
      } else {
        celebrateT.current = 0;
        setCelebrating(true);
      }
    }
  };

  // Celebration countdown in game time (stops while paused).
  useAnimationFrame(celebrating && !paused && !finished, (dt) => {
    celebrateT.current += dt;
    if (celebrateT.current >= content.celebrateSec) {
      celebrateT.current = -1e9; // only advance once
      setCelebrating(false);
      setLevelIdx(levelIdx + 1);
      setPieces(makeLevel(content, seed, levelIdx + 1));
    }
  });

  // ---- drag / tap ----
  interface Drag {
    pointerId: number;
    id: number;
    from: 'tray' | 'grid';
    sx: number; sy: number; // start (area coords)
    x: number; y: number; // finger now (area coords)
    offX: number; offY: number; // where the finger grabbed the piece, in cells
    moved: boolean;
  }
  const drag = useRef<Drag | null>(null);
  const [, setTick] = useState(0);
  const locked = paused || finished || celebrating;
  useEffect(() => {
    if (locked) {
      drag.current = null;
      setTick((n) => n + 1);
    }
  }, [locked]);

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
    // "over the grid" = the piece's centre is near the grid
    const cx = left + (w * cell) / 2, cy = top + (h * cell) / 2;
    const over =
      cx > gridLeft - cell * 0.5 && cx < gridLeft + cols * cell + cell * 0.5 && cy > gridTop - cell * 0.5 && cy < gridTop + rows * cell + cell * 0.5;
    return { p, r, c, left, top, over, ok: over && fits(pieces, p.id, p.rot, r, c) };
  };

  const pressHandlers = (id: number, from: 'tray' | 'grid', grab: (e: PointerEvent<HTMLDivElement>) => { offX: number; offY: number }) => ({
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
      if (locked || drag.current) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      const { x, y } = local(e);
      drag.current = { pointerId: e.pointerId, id, from, sx: x, sy: y, x, y, ...grab(e), moved: false };
    },
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => {
      const d = drag.current;
      if (!d || d.pointerId !== e.pointerId) return;
      const { x, y } = local(e);
      d.x = x;
      d.y = y;
      if (!d.moved && Math.hypot(x - d.sx, y - d.sy) > 8) d.moved = true;
      if (d.moved) setTick((n) => n + 1);
    },
    onPointerUp: (e: PointerEvent<HTMLDivElement>) => {
      const d = drag.current;
      if (!d || d.pointerId !== e.pointerId) return;
      drag.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
      if (locked) return;
      if (!d.moved) {
        // Tap = turn 90°. A placed piece stays put if it still fits, else goes back to the tray.
        const p = pieces.find((q) => q.id === d.id)!;
        const rot = (p.rot + 1) % 4;
        const at = p.at && fits(pieces, p.id, rot, p.at.r, p.at.c) ? p.at : null;
        commit(pieces.map((q) => (q.id === p.id ? { ...q, rot, at } : q)));
        return;
      }
      const t = target(d);
      if (t.ok) commit(pieces.map((q) => (q.id === d.id ? { ...q, at: { r: t.r, c: t.c } } : q)));
      else if (d.from === 'grid' && !t.over) commit(pieces.map((q) => (q.id === d.id ? { ...q, at: null } : q))); // dragged off = remove
      else setTick((n) => n + 1); // invalid: snaps back
    },
    onPointerCancel: (e: PointerEvent<HTMLDivElement>) => {
      if (drag.current?.pointerId === e.pointerId) drag.current = null;
      setTick((n) => n + 1);
    },
  });

  // ---- drawing helpers ----
  const d = drag.current && drag.current.moved ? drag.current : null;
  const dt = d ? target(d) : null;
  const timeFrac = durationMs > 0 ? Math.max(0, Math.min(1, timeLeftMs / durationMs)) : 0;

  // Tray slots, laid out like flex-wrap (computed so the slots never jump).
  const traySlots: { p: Piece; x: number; y: number; s: number }[] = [];
  {
    let x = 0, y = 0, rowH = 0;
    const W = size.w - 16;
    const rowsOf: (typeof traySlots)[] = [[]];
    for (const p of pieces) {
      const s = slotSize(p, tc);
      if (x > 0 && x + s > W) {
        y += rowH + SLOT_GAP;
        x = 0;
        rowH = 0;
        rowsOf.push([]);
      }
      rowsOf[rowsOf.length - 1].push({ p, x, y, s });
      x += s + SLOT_GAP;
      rowH = Math.max(rowH, s);
    }
    // centre each row
    for (const row of rowsOf) {
      const last = row[row.length - 1];
      const shift = last ? (W - (last.x + last.s)) / 2 : 0;
      for (const slot of row) traySlots.push({ ...slot, x: slot.x + 8 + shift, y: slot.y + trayTop + TRAY_HINT_H });
    }
  }

  return (
    <GameSurface style={{ background: 'linear-gradient(#bfe6ff, var(--bg) 45%, #ffe1b8)', fontFamily: 'var(--font)', color: 'var(--ink)' }}>
      {/* HUD */}
      <div style={styles.hud}>
        <div style={styles.hudRow}>
          <span style={styles.chip}>⭐ Score {score}</span>
          <span style={styles.chip}>
            🧊 {content.levelText} {Math.min(levelIdx + 1, content.levels.length)}/{content.levels.length}
          </span>
        </div>
        <div style={styles.timerTrack} aria-label="time left">
          <div style={{ ...styles.timerFill, transform: `scaleX(${timeFrac})` }} />
        </div>
      </div>

      <div ref={areaRef} style={styles.area}>
        {/* Cooler grid */}
        <div
          style={{
            ...styles.cooler,
            left: gridLeft - 8,
            top: gridTop - 2,
            width: cols * cell + 16,
            height: rows * cell + 12,
          }}
        />
        {Array.from({ length: rows * cols }, (_, i) => (
          <div
            key={i}
            style={{
              ...styles.slotCell,
              width: cell,
              height: cell,
              transform: `translate(${gridLeft + (i % cols) * cell}px, ${gridTop + Math.floor(i / cols) * cell}px)`,
            }}
          />
        ))}

        {/* Ghost of where the dragged piece will land */}
        {dt && dt.ok &&
          rotated(dt.p.base, dt.p.rot).map(([r, c], i) => (
            <div
              key={`g${i}`}
              style={{
                ...styles.ghost,
                width: cell,
                height: cell,
                transform: `translate(${gridLeft + (c + dt.c) * cell}px, ${gridTop + (r + dt.r) * cell}px)`,
              }}
            >
              ✓
            </div>
          ))}

        {/* Placed pieces: each cell is its own touch target (bounding boxes overlap) */}
        {pieces.map((p) => {
          if (!p.at) return null;
          const at = p.at;
          const handlers = pressHandlers(p.id, 'grid', (e) => {
            const { x, y } = local(e);
            return { offX: (x - (gridLeft + at.c * cell)) / cell, offY: (y - (gridTop + at.r * cell)) / cell };
          });
          return (
            <PieceView
              key={p.id}
              piece={p}
              look={content.pieces[p.look]}
              size={cell}
              x={gridLeft + at.c * cell}
              y={gridTop + at.r * cell}
              faded={d?.id === p.id}
              cellHandlers={handlers}
            />
          );
        })}

        {/* Tray */}
        <div style={{ ...styles.trayHint, top: trayTop }}>{content.trayHint}</div>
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
                {...(p.at ? {} : handlers)}
                style={{
                  ...styles.traySlot,
                  width: s,
                  height: s,
                  transform: `translate(${x}px, ${y}px)`,
                  borderStyle: p.at ? 'dashed' : 'solid',
                  background: p.at ? 'transparent' : 'rgba(255,255,255,0.75)',
                  pointerEvents: p.at ? 'none' : 'auto',
                }}
              >
                {p.at && <span style={{ fontSize: 18, opacity: 0.5 }}>✓</span>}
              </div>
              {!p.at && <PieceView piece={p} look={content.pieces[p.look]} size={tc} x={px} y={py} faded={d?.id === p.id} />}
            </div>
          );
        })}

        {/* The piece following the finger */}
        {d && dt && (
          <>
            <PieceView piece={dt.p} look={content.pieces[dt.p.look]} size={cell} x={dt.left} y={dt.top} lifted bad={dt.over && !dt.ok} />
            {dt.over && !dt.ok && (
              <div style={{ ...styles.badMark, transform: `translate(${dt.left - 14}px, ${dt.top - 14}px)` }}>✗</div>
            )}
            {!dt.over && d.from === 'grid' && (
              <div style={{ ...styles.badMark, background: 'var(--card)', color: 'var(--ink)', transform: `translate(${dt.left - 14}px, ${dt.top - 14}px)` }}>↩</div>
            )}
          </>
        )}
      </div>

      {celebrating && (
        <div style={styles.doneWrap}>
          <div className="card" style={{ ...styles.doneCard, animation: 'none' }}>
            <div style={{ fontSize: 30, fontWeight: 900 }}>{content.packedText}</div>
          </div>
        </div>
      )}
      {finished && (
        <div style={styles.doneWrap}>
          <div className="card" style={styles.doneCard}>
            <div style={{ fontSize: 32, fontWeight: 900 }}>{content.doneText}</div>
            {coolersDone === content.levels.length && <div style={{ fontWeight: 800 }}>{content.allDoneText}</div>}
            <div>{detail}</div>
          </div>
        </div>
      )}
    </GameSurface>
  );
}

// ---------- one piece drawn as cells with outer outline, pattern and emoji ----------
type Look = BeachDayContent['pieces'][number];

function patternCss(look: Look, size: number): CSSProperties {
  const light = 'rgba(255,255,255,0.55)';
  const dark = 'rgba(43,33,24,0.18)';
  const u = Math.max(4, Math.round(size / 7));
  switch (look.pattern) {
    case 'stripes':
      return { backgroundImage: `repeating-linear-gradient(45deg, ${light} 0 ${u}px, transparent ${u}px ${u * 2}px)` };
    case 'diag':
      return { backgroundImage: `repeating-linear-gradient(-45deg, ${dark} 0 ${u / 2}px, transparent ${u / 2}px ${u * 2}px)` };
    case 'dots':
      return { backgroundImage: `radial-gradient(circle, ${light} 0 ${u * 0.45}px, transparent ${u * 0.5}px)`, backgroundSize: `${u * 2}px ${u * 2}px` };
    case 'checks':
      return {
        backgroundImage: `conic-gradient(${dark} 25%, transparent 0 50%, ${dark} 0 75%, transparent 0)`,
        backgroundSize: `${u * 2}px ${u * 2}px`,
      };
    case 'hlines':
      return { backgroundImage: `repeating-linear-gradient(0deg, ${dark} 0 2px, transparent 2px ${u * 1.5}px)` };
    case 'vlines':
      return { backgroundImage: `repeating-linear-gradient(90deg, ${dark} 0 2px, transparent 2px ${u * 1.5}px)` };
    case 'grid':
      return {
        backgroundImage: `linear-gradient(${dark} 2px, transparent 2px), linear-gradient(90deg, ${dark} 2px, transparent 2px)`,
        backgroundSize: `${u * 1.6}px ${u * 1.6}px`,
      };
    default:
      return {};
  }
}

function PieceView({
  piece, look, size, x, y, faded, lifted, bad, cellHandlers,
}: {
  piece: Piece; look: Look; size: number; x: number; y: number;
  faded?: boolean; lifted?: boolean; bad?: boolean;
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
        position: 'absolute',
        left: 0,
        top: 0,
        transform: `translate(${x}px, ${y}px)${lifted ? ' scale(1.04)' : ''}`,
        opacity: faded ? 0.3 : bad ? 0.8 : 1,
        filter: lifted ? 'drop-shadow(0 8px 6px rgba(0,0,0,0.3))' : undefined,
        zIndex: lifted ? 5 : 1,
        pointerEvents: 'none',
        willChange: lifted ? 'transform' : undefined,
      }}
      aria-label={look.label}
    >
      {cells.map(([r, c], i) => (
        <div
          key={i}
          {...(cellHandlers ?? {})}
          style={{
            position: 'absolute',
            left: c * size,
            top: r * size,
            width: size,
            height: size,
            background: look.color,
            ...pattern,
            // outline only on the piece's outer edges
            borderTop: has.has(`${r - 1},${c}`) ? 'none' : border,
            borderBottom: has.has(`${r + 1},${c}`) ? 'none' : border,
            borderLeft: has.has(`${r},${c - 1}`) ? 'none' : border,
            borderRight: has.has(`${r},${c + 1}`) ? 'none' : border,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: size * 0.6,
            lineHeight: 1,
            pointerEvents: cellHandlers ? 'auto' : 'none',
            touchAction: 'none',
            cursor: cellHandlers ? 'grab' : undefined,
          }}
        >
          {i === 0 ? look.emoji : null}
        </div>
      ))}
    </div>
  );
}

const styles: Record<string, CSSProperties> = {
  hud: { position: 'absolute', top: 0, left: 0, right: 0, height: HUD_H, padding: '10px 12px 8px', zIndex: 2, pointerEvents: 'none' },
  hudRow: { display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 8 },
  chip: {
    background: 'var(--card)',
    border: '3px solid var(--ink)',
    borderRadius: 999,
    padding: '4px 12px',
    fontSize: 18,
    fontWeight: 800,
    boxShadow: '0 3px 0 var(--ink)',
  },
  timerTrack: { height: 14, border: '3px solid var(--ink)', borderRadius: 999, background: 'var(--card)', overflow: 'hidden' },
  timerFill: { height: '100%', background: 'var(--sun)', transformOrigin: 'left center', transition: 'transform 0.25s linear' },
  area: { position: 'absolute', top: HUD_H, left: 0, right: 0, bottom: 0, touchAction: 'none' },
  cooler: {
    position: 'absolute',
    background: 'var(--sky)',
    border: '4px solid var(--ink)',
    borderRadius: 14,
    boxShadow: '0 5px 0 var(--ink)',
  },
  slotCell: {
    position: 'absolute',
    left: 0,
    top: 0,
    background: '#e9f6ff',
    border: '1px dashed rgba(43,33,24,0.35)',
  },
  ghost: {
    position: 'absolute',
    left: 0,
    top: 0,
    background: 'rgba(42,157,75,0.25)',
    border: '3px solid var(--good)',
    color: 'var(--good)',
    fontWeight: 900,
    fontSize: 20,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
    pointerEvents: 'none',
  },
  trayHint: { position: 'absolute', left: 0, right: 0, height: TRAY_HINT_H, textAlign: 'center', fontSize: 16, fontWeight: 800, color: 'var(--muted)' },
  traySlot: {
    position: 'absolute',
    left: 0,
    top: 0,
    border: '2px solid rgba(43,33,24,0.3)',
    borderRadius: 12,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    touchAction: 'none',
    cursor: 'grab',
  },
  badMark: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: 30,
    height: 30,
    borderRadius: '50%',
    background: 'var(--bad)',
    color: '#fff',
    border: '3px solid var(--ink)',
    fontWeight: 900,
    fontSize: 18,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 6,
    pointerEvents: 'none',
  },
  doneWrap: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'rgba(43, 33, 24, 0.35)',
    zIndex: 10,
  },
  doneCard: { textAlign: 'center', fontSize: 20 },
};
