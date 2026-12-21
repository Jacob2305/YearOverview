import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import type { RoundProps } from '../types';
import type { TangYuanContent } from './content';
import { GameSurface } from '../../ui/GameSurface';
import { makeRng } from '../../ui/rng';
import { useAnimationFrame, useFinishOnce, useProgress, useTimeUp } from '../../ui/hooks';

// One falling thing. x and y are fractions of the play area (0..1),
// so nothing breaks if the screen is resized mid-game.
interface Item {
  id: number;
  good: boolean;
  index: number; // which entry in goodItems / wrongItems
  x: number; // center, 0..1 of width
  y: number; // center, 0..1 of height
}

// A floating "+1" / "Oops!" label.
interface Popup {
  id: number;
  text: string;
  good: boolean;
  x: number;
  y: number;
  born: number; // game time in seconds
}

const BOWL_HEIGHT = 0.09; // fraction of play-area height
const BOWL_BOTTOM = 0.03; // gap under the bowl, fraction of height
const POPUP_LIFE = 0.8; // seconds
const SHAKE_LIFE = 0.35; // seconds

export function Game({ content, seed, durationMs, timeLeftMs, paused, onProgress, onFinish }: RoundProps<TangYuanContent>) {
  // ---- container size (measured, so everything scales with the screen) ----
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

  // ---- per-frame game state lives in refs (no re-render per change) ----
  const rng = useRef(makeRng(seed));
  const time = useRef(0); // accumulated game time in seconds (pauses stop it)
  const nextSpawn = useRef(0.5);
  const nextId = useRef(1);
  const items = useRef<Item[]>([]);
  const popups = useRef<Popup[]>([]);
  const bowlX = useRef(0.5);
  const caught = useRef(0);
  const oops = useRef(0);
  const shakeUntil = useRef(-1);

  const [finished, setFinished] = useState(false);
  const [, setTick] = useState(0); // bump once per frame to redraw

  const { finish } = useFinishOnce(onFinish);
  const reportProgress = useProgress(onProgress);

  const targetPoints = Math.max(1, content.targetCatches * content.pointsPerCatch);
  const netPoints = () =>
    Math.max(0, caught.current * content.pointsPerCatch - oops.current * content.penaltyPerWrong);
  const score = () => Math.max(0, Math.min(100, Math.round((netPoints() / targetPoints) * 100)));

  // ---- time's up: report partial score once and stop ----
  useTimeUp(timeLeftMs, () => {
    setFinished(true);
    finish({ score: score(), detail: `${caught.current} caught, ${oops.current} oops` });
  });

  // ---- main loop ----
  useAnimationFrame(!paused && !finished, (dt) => {
    time.current += dt;
    const t = time.current;
    const itemW = content.itemSize; // fraction of width
    const itemH = (content.itemSize * size.w) / size.h; // same size as fraction of height
    const speed = Math.min(content.maxFallSpeed, content.startFallSpeed + content.speedUpPerSecond * t);

    // Spawn new items on a game-time schedule, using the seeded rng only here
    // so every team gets the same sequence.
    while (t >= nextSpawn.current) {
      const r = rng.current;
      const good = r.next() >= content.wrongChance;
      const list = good ? content.goodItems : content.wrongItems;
      items.current.push({
        id: nextId.current++,
        good,
        index: Math.floor(r.next() * list.length),
        x: itemW / 2 + r.next() * (1 - itemW),
        y: -itemH / 2,
      });
      const gap = Math.max(content.minSpawnEverySec, content.spawnEverySec - content.spawnSpeedUpPerSecond * nextSpawn.current);
      nextSpawn.current += gap;
    }

    // Move items and check for catches.
    const bowlTop = 1 - BOWL_BOTTOM - BOWL_HEIGHT;
    const half = content.bowlWidth / 2;
    const kept: Item[] = [];
    for (const it of items.current) {
      const prevBottom = it.y + itemH / 2;
      it.y += speed * dt;
      const bottom = it.y + itemH / 2;
      // Caught when the item's bottom crosses the bowl rim and it overlaps the bowl.
      const crossedRim = prevBottom < bowlTop + BOWL_HEIGHT * 0.5 && bottom >= bowlTop;
      const overBowl = Math.abs(it.x - bowlX.current) < half + itemW * 0.25;
      if (crossedRim && overBowl && bottom <= bowlTop + BOWL_HEIGHT) {
        if (it.good) caught.current++;
        else {
          oops.current++;
          shakeUntil.current = t + SHAKE_LIFE;
        }
        popups.current.push({
          id: nextId.current++,
          text: it.good ? content.plusText : `${content.oopsText} -${content.penaltyPerWrong}`,
          good: it.good,
          x: it.x,
          y: bowlTop,
          born: t,
        });
        continue;
      }
      if (it.y - itemH / 2 < 1) kept.push(it); // drop items that fell off-screen
    }
    items.current = kept;
    popups.current = popups.current.filter((p) => t - p.born < POPUP_LIFE);

    reportProgress(score());
    setTick((n) => n + 1);
  });

  // ---- dragging: finger anywhere on the play area moves the bowl ----
  const dragging = useRef(false);
  const moveBowl = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const half = content.bowlWidth / 2;
    const x = (e.clientX - rect.left) / rect.width;
    bowlX.current = Math.max(half, Math.min(1 - half, x));
    if (paused || finished) setTick((n) => n + 1); // loop is stopped, redraw anyway
  };
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (paused || finished) return;
    dragging.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    moveBowl(e);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (dragging.current && !paused && !finished) moveBowl(e);
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    dragging.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };

  // ---- drawing ----
  const px = (fx: number) => fx * size.w;
  const py = (fy: number) => fy * size.h;
  const itemPx = content.itemSize * size.w;
  const bowlW = content.bowlWidth * size.w;
  const bowlH = BOWL_HEIGHT * size.h;
  const shaking = time.current < shakeUntil.current;
  const shakeOffset = shaking ? Math.sin(time.current * 60) * 8 : 0;
  const timeFrac = durationMs > 0 ? Math.max(0, Math.min(1, timeLeftMs / durationMs)) : 0;

  return (
    <GameSurface style={{ background: 'linear-gradient(var(--bg), #ffe1b8)', fontFamily: 'var(--font)', color: 'var(--ink)' }}>
      {/* Top bar: score, caught count, timer */}
      <div style={styles.hud}>
        <div style={styles.hudRow}>
          <span style={styles.chip}>⭐ Score {score()}</span>
          <span style={styles.chip}>
            ✓ {caught.current} &nbsp; ✗ {oops.current}
          </span>
        </div>
        <div style={styles.timerTrack} aria-label="time left">
          <div style={{ ...styles.timerFill, transform: `scaleX(${timeFrac})` }} />
        </div>
      </div>

      {/* Play area */}
      <div
        ref={areaRef}
        style={styles.area}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        {items.current.map((it) => (
          <div
            key={it.id}
            style={{
              ...styles.item,
              width: itemPx,
              height: itemPx,
              transform: `translate(${px(it.x) - itemPx / 2}px, ${py(it.y) - itemPx / 2}px)`,
            }}
          >
            {it.good ? (
              <TangYuanBall color={content.goodItems[it.index].color} size={itemPx} />
            ) : (
              <span style={{ fontSize: itemPx * 0.8, lineHeight: 1 }} aria-label={content.wrongItems[it.index].label}>
                {content.wrongItems[it.index].emoji}
              </span>
            )}
          </div>
        ))}

        {popups.current.map((p) => {
          const age = (time.current - p.born) / POPUP_LIFE;
          return (
            <div
              key={p.id}
              style={{
                ...styles.popup,
                background: p.good ? 'var(--card)' : 'var(--ink)',
                color: p.good ? 'var(--ink)' : 'var(--card)',
                opacity: 1 - age,
                transform: `translate(-50%, 0) translate(${px(p.x)}px, ${py(p.y) - 30 - age * 50}px)`,
              }}
            >
              {p.text}
            </div>
          );
        })}

        {/* Bowl */}
        <div
          style={{
            ...styles.bowl,
            width: bowlW,
            height: bowlH,
            bottom: BOWL_BOTTOM * size.h,
            transform: `translateX(${px(bowlX.current) - bowlW / 2 + shakeOffset}px)`,
          }}
        >
          <span style={styles.bowlLabel}>{shaking ? '😖' : content.bowlLabel}</span>
        </div>
      </div>

      {finished && (
        <div style={styles.doneWrap}>
          <div className="card" style={styles.doneCard}>
            <div style={{ fontSize: 32, fontWeight: 900 }}>{content.doneText}</div>
            <div>
              {caught.current} caught, {oops.current} oops
            </div>
          </div>
        </div>
      )}
    </GameSurface>
  );
}

// A cute CSS-drawn rice ball with a face (so it never relies on color alone).
function TangYuanBall({ color, size }: { color: string; size: number }) {
  const eye: CSSProperties = {
    position: 'absolute',
    top: '42%',
    width: size * 0.08,
    height: size * 0.08,
    borderRadius: '50%',
    background: 'var(--ink)',
  };
  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        borderRadius: '50%',
        background: `radial-gradient(circle at 32% 28%, #fff 0 18%, ${color} 40%)`,
        border: '3px solid var(--ink)',
      }}
    >
      <div style={{ ...eye, left: '30%' }} />
      <div style={{ ...eye, right: '30%' }} />
      {/* smile */}
      <div
        style={{
          position: 'absolute',
          left: '38%',
          top: '54%',
          width: '24%',
          height: '12%',
          borderBottom: '2px solid var(--ink)',
          borderRadius: '0 0 50% 50%',
        }}
      />
    </div>
  );
}

const styles: Record<string, CSSProperties> = {
  hud: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    padding: '10px 12px 8px',
    zIndex: 2,
    pointerEvents: 'none',
  },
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
    position: 'absolute',
    inset: 0,
    touchAction: 'none',
    cursor: 'grab',
  },
  item: {
    position: 'absolute',
    left: 0,
    top: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    willChange: 'transform',
    pointerEvents: 'none',
  },
  popup: {
    position: 'absolute',
    left: 0,
    top: 0,
    padding: '2px 10px',
    borderRadius: 999,
    border: '2px solid var(--ink)',
    fontSize: 18,
    fontWeight: 900,
    whiteSpace: 'nowrap',
    pointerEvents: 'none',
  },
  bowl: {
    position: 'absolute',
    left: 0,
    minHeight: 48,
    background: 'var(--road)',
    border: '3px solid var(--ink)',
    borderTop: '6px solid var(--ink)',
    borderRadius: '8px 8px 999px 999px',
    boxShadow: '0 4px 0 var(--ink)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    willChange: 'transform',
    pointerEvents: 'none',
  },
  bowlLabel: { color: 'var(--card)', fontWeight: 900, fontSize: 18 },
  doneWrap: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'rgba(43, 33, 24, 0.35)',
    zIndex: 3,
  },
  doneCard: { textAlign: 'center', fontSize: 20 },
};
