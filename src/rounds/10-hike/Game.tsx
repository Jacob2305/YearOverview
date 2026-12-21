import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import type { RoundProps } from '../types';
import type { HikeContent } from './content';
import { GameSurface } from '../../ui/GameSurface';
import { useAnimationFrame, useFinishOnce, useProgress, useTimeUp } from '../../ui/hooks';
import { cellX, cellY, DIRS, makeAllMazes, step, type Dir } from './maze';
import { MazeMap } from './MazeMap';

const NIGHT = '10, 14, 30'; // rgb of the darkness
const BANNER_SEC = 2.2; // how long "Made it!" stays up (game time)
const MOVE_ANIM = '0.13s ease-out'; // hiker + light glide between cells

export function Game({ content, seed, durationMs, timeLeftMs, paused, onProgress, onFinish }: RoundProps<HikeContent>) {
  // Same mazes the teammates see on their map.
  const mazes = useMemo(() => makeAllMazes(seed, content), [seed, content]);
  const count = mazes.length;

  // ---- measure the maze area so cells fill the screen ----
  const areaRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 375, h: 420 });
  useEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth || 375, h: el.clientHeight || 420 });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // ---- game state in refs; setTick redraws after each move ----
  const mazeIdx = useRef(0);
  const pos = useRef(mazes[0].start);
  const mazesDone = useRef(0);
  const best = useRef(0); // best progress (0..1) in the current maze, never goes down
  const moves = useRef(0);
  const [, setTick] = useState(0);
  const [finished, setFinished] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const bannerLeft = useRef(0);
  const hikerRef = useRef<HTMLDivElement>(null);

  const { finish } = useFinishOnce(onFinish);
  const reportProgress = useProgress(onProgress);

  const score = () => Math.max(0, Math.min(100, Math.round((100 * (mazesDone.current + best.current)) / count)));
  const detail = () =>
    `${mazesDone.current} of ${count} mazes` +
    (mazesDone.current < count && best.current > 0 ? ` + ${Math.round(best.current * 100)}% of the next` : '');

  useTimeUp(timeLeftMs, () => {
    setFinished(true);
    finish({ score: score(), detail: detail() });
  });

  // ---- moving ----
  const move = (dir: Dir) => {
    if (paused || finished) return;
    const m = mazes[mazeIdx.current];
    const next = step(m, pos.current, dir);
    if (next < 0) {
      bump(dir);
      return;
    }
    pos.current = next;
    moves.current++;
    const progress = 1 - m.distToGoal[next] / Math.max(1, m.distToGoal[m.start]);
    best.current = Math.max(best.current, progress);

    if (next === m.goal) {
      mazesDone.current++;
      best.current = 0;
      if (mazesDone.current >= count) {
        // Finished every maze early.
        setFinished(true);
        finish({ score: score(), detail: `All ${count} mazes!` });
      } else {
        mazeIdx.current++;
        pos.current = mazes[mazeIdx.current].start;
        releaseHeld(); // don't keep walking into the new maze
        bannerLeft.current = BANNER_SEC;
        setBanner(`${content.clearedText} ${content.nextMazeText} ${mazeIdx.current + 1}!`);
      }
    }
    reportProgress(score());
    setTick((n) => n + 1);
  };

  // Little shove toward the wall and back.
  const bump = (dir: Dir) => {
    const d = DIRS[dir];
    hikerRef.current?.animate?.(
      [
        { transform: 'translate(0, 0)' },
        { transform: `translate(${d.dx * 7}px, ${d.dy * 7}px) rotate(${d.dx ? 10 : 0}deg)` },
        { transform: 'translate(-2px, 0)' },
        { transform: 'translate(0, 0)' },
      ],
      { duration: 200 },
    );
    navigator.vibrate?.(25);
  };

  // ---- D-pad hold-to-repeat (counted in game time, so pause freezes it) ----
  const held = useRef<Dir | null>(null);
  const heldMs = useRef(0);
  const nextRepeat = useRef(0);
  const [holding, setHolding] = useState(false);
  const releaseHeld = () => {
    held.current = null;
    setHolding(false);
  };
  useEffect(() => {
    if (paused) releaseHeld();
  }, [paused]);

  useAnimationFrame(!paused && !finished && (holding || banner !== null), (dt) => {
    if (held.current) {
      heldMs.current += dt * 1000;
      while (held.current && heldMs.current >= nextRepeat.current) {
        nextRepeat.current += content.repeatEveryMs;
        move(held.current);
      }
    }
    if (bannerLeft.current > 0) {
      bannerLeft.current -= dt;
      if (bannerLeft.current <= 0) setBanner(null);
    }
  });

  const padDown = (dir: Dir) => (e: PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (paused || finished) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    held.current = dir;
    heldMs.current = 0;
    nextRepeat.current = content.repeatDelayMs;
    setHolding(true);
    move(dir);
  };
  const padUp = (dir: Dir) => () => {
    if (held.current === dir) releaseHeld();
  };

  // ---- swipe on the maze: one cell per swipe ----
  const swipe = useRef<{ x: number; y: number; used: boolean } | null>(null);
  const onSwipeDown = (e: PointerEvent<HTMLDivElement>) => {
    if (paused || finished) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    swipe.current = { x: e.clientX, y: e.clientY, used: false };
  };
  const onSwipeMove = (e: PointerEvent<HTMLDivElement>) => {
    const s = swipe.current;
    if (!s || s.used) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < content.swipeMinPx) return;
    s.used = true;
    move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
  };
  const onSwipeUp = () => {
    swipe.current = null;
  };

  // ---- drawing ----
  const m = mazes[mazeIdx.current];
  const cell = Math.max(12, Math.floor(Math.min((size.w - 16) / m.cols, (size.h - 16) / m.rows)));
  const boardW = cell * m.cols;
  const boardH = cell * m.rows;
  const hx = (cellX(m, pos.current) + 0.5) * cell;
  const hy = (cellY(m, pos.current) + 0.5) * cell;
  const R = content.lightRadiusCells * cell;
  const D = boardW + boardH; // darkness sheet half-size: covers the board from anywhere
  const timeFrac = durationMs > 0 ? Math.max(0, Math.min(1, timeLeftMs / durationMs)) : 0;

  return (
    <GameSurface style={{ background: `rgb(${NIGHT})`, fontFamily: 'var(--font)', color: 'var(--ink)' }}>
      <div style={styles.column}>
        {/* HUD */}
        <div style={styles.hud}>
          <div style={styles.hudRow}>
            <span style={styles.chip}>⭐ Score {score()}</span>
            <span style={styles.chip}>
              🗺️ {content.mazeLabel} {mazeIdx.current + 1} / {count}
            </span>
          </div>
          <div style={styles.timerTrack} aria-label="time left">
            <div style={{ ...styles.timerFill, transform: `scaleX(${timeFrac})` }} />
          </div>
        </div>

        {/* Maze in the dark (swipe here) */}
        <div
          ref={areaRef}
          style={styles.area}
          onPointerDown={onSwipeDown}
          onPointerMove={onSwipeMove}
          onPointerUp={onSwipeUp}
          onPointerCancel={onSwipeUp}
        >
          {/* key = maze number, so a new maze starts fresh (no sliding light from the old goal) */}
          <div key={mazeIdx.current} style={{ ...styles.board, width: boardW, height: boardH }}>
            <MazeMap maze={m} startEmoji={content.startEmoji} goalEmoji={content.goalEmoji} width={boardW} height={boardH} />
            {/* darkness with a hole of light around the hiker */}
            <div
              style={{
                ...styles.dark,
                width: D * 2,
                height: D * 2,
                transform: `translate(${hx - D}px, ${hy - D}px)`,
                background: `radial-gradient(circle at center, rgba(${NIGHT},0) 0px, rgba(${NIGHT},0) ${R * 0.55}px, rgba(${NIGHT},${content.darkness}) ${R}px)`,
              }}
            />
            <div
              style={{
                ...styles.hiker,
                width: cell,
                height: cell,
                transform: `translate(${hx - cell / 2}px, ${hy - cell / 2}px)`,
              }}
            >
              <div ref={hikerRef} style={{ fontSize: cell * 0.72, lineHeight: 1 }} aria-label="you">
                {content.hikerEmoji}
              </div>
            </div>
          </div>

          {banner && (
            <div style={styles.bannerWrap}>
              <div style={styles.banner}>{banner}</div>
            </div>
          )}
        </div>

        {/* D-pad: up on top, left/down/right below (like arrow keys) */}
        <div style={styles.pad}>
          {(['up', 'left', 'down', 'right'] as Dir[]).map((dir) => (
            <button
              key={dir}
              aria-label={dir}
              style={{ ...styles.padBtn, gridArea: dir }}
              onPointerDown={padDown(dir)}
              onPointerUp={padUp(dir)}
              onPointerCancel={padUp(dir)}
              onLostPointerCapture={padUp(dir)}
              onContextMenu={(e) => e.preventDefault()}
            >
              {ARROWS[dir]}
            </button>
          ))}
        </div>
      </div>

      {finished && (
        <div style={styles.doneWrap}>
          <div className="card" style={styles.doneCard}>
            <div style={{ fontSize: 32, fontWeight: 900 }}>
              {content.goalEmoji} {content.doneText}
            </div>
            <div>{mazesDone.current >= count ? `All ${count} mazes!` : detail()}</div>
          </div>
        </div>
      )}
    </GameSurface>
  );
}

const ARROWS: Record<Dir, string> = { up: '▲', down: '▼', left: '◀', right: '▶' };

const styles: Record<string, CSSProperties> = {
  column: { position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column' },
  hud: { padding: '10px 12px 8px', flex: 'none' },
  hudRow: { display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 8 },
  chip: {
    background: 'var(--card)',
    border: '3px solid var(--ink)',
    borderRadius: 999,
    padding: '4px 12px',
    fontSize: 18,
    fontWeight: 800,
    boxShadow: '0 3px 0 var(--ink)',
    whiteSpace: 'nowrap',
  },
  timerTrack: {
    height: 14,
    border: '3px solid var(--ink)',
    borderRadius: 999,
    background: 'var(--card)',
    overflow: 'hidden',
  },
  timerFill: {
    height: '100%',
    background: 'var(--sun)',
    transformOrigin: 'left center',
    transition: 'transform 0.25s linear',
  },
  area: {
    position: 'relative',
    flex: 1,
    minHeight: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    touchAction: 'none',
  },
  board: { position: 'relative', overflow: 'hidden', borderRadius: 6 },
  dark: {
    position: 'absolute',
    left: 0,
    top: 0,
    pointerEvents: 'none',
    transition: `transform ${MOVE_ANIM}`,
    willChange: 'transform',
  },
  hiker: {
    position: 'absolute',
    left: 0,
    top: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    pointerEvents: 'none',
    transition: `transform ${MOVE_ANIM}`,
    willChange: 'transform',
  },
  bannerWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 12,
    display: 'flex',
    justifyContent: 'center',
    pointerEvents: 'none',
  },
  banner: {
    background: 'var(--sun)',
    border: '3px solid var(--ink)',
    borderRadius: 999,
    padding: '6px 16px',
    fontSize: 18,
    fontWeight: 900,
    boxShadow: '0 3px 0 var(--ink)',
    textAlign: 'center',
    maxWidth: '92%',
  },
  pad: {
    flex: 'none',
    display: 'grid',
    gridTemplateAreas: '". up ." "left down right"',
    gridTemplateColumns: 'repeat(3, 72px)',
    gridTemplateRows: 'repeat(2, 64px)',
    gap: 8,
    justifyContent: 'center',
    padding: '8px 0 14px',
  },
  padBtn: {
    width: '100%',
    height: '100%',
    padding: 0,
    fontSize: 26,
    background: 'var(--card)',
    touchAction: 'none',
  },
  doneWrap: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'rgba(43, 33, 24, 0.45)',
    zIndex: 3,
  },
  doneCard: { textAlign: 'center', fontSize: 20 },
};
