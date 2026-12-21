import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { RoundProps } from '../types';
import type { VolunteerDayContent } from './content';
import { GameSurface } from '../../ui/GameSurface';
import { makeRng } from '../../ui/rng';
import { useAnimationFrame, useFinishOnce, useProgress, useTimeUp } from '../../ui/hooks';

// One plot in the field. A plot is empty until a tree is planted in it.
interface Plot {
  thirst: number; // index into content.thirstLevels (decided by the seed up front)
  planted: boolean;
  water: number; // 0..1
  grown: number; // seconds of healthy growing so far
  wilted: boolean;
  reviveTapsLeft: number;
  splashAt: number; // game time of the last watering (for the 💦 animation)
  shakeAt: number; // game time of a "not yet" tap (seed not ready)
}

const SPLASH_LIFE = 0.6; // seconds
const SHAKE_LIFE = 0.3; // seconds

export function Game({ content, seed, durationMs, timeLeftMs, paused, onProgress, onFinish }: RoundProps<VolunteerDayContent>) {
  const plotCount = content.columns * content.rows;

  // ---- grid size (measured, so the emoji scale with the screen) ----
  const gridRef = useRef<HTMLDivElement>(null);
  const [gridSize, setGridSize] = useState({ w: 351, h: 480 });
  useEffect(() => {
    const el = gridRef.current;
    if (!el) return;
    const measure = () => setGridSize({ w: el.clientWidth || 351, h: el.clientHeight || 480 });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // ---- game state in refs (redrawn once per frame) ----
  const time = useRef(0); // game time in seconds
  const nextSeedAt = useRef(0); // game time when the next sapling can be planted
  const plots = useRef<Plot[]>([]);
  if (plots.current.length !== plotCount) {
    // Each plot's thirst is seeded by its position, so every team gets the same field.
    const rng = makeRng(seed);
    plots.current = Array.from({ length: plotCount }, () => ({
      thirst: Math.floor(rng.next() * content.thirstLevels.length),
      planted: false,
      water: 0,
      grown: 0,
      wilted: false,
      reviveTapsLeft: 0,
      splashAt: -99,
      shakeAt: -99,
    }));
  }

  const [finished, setFinished] = useState(false);
  const [, setTick] = useState(0);

  const { finish } = useFinishOnce(onFinish);
  const reportProgress = useProgress(onProgress);

  const lastStage = content.stages.length - 1;
  const stageOf = (p: Plot) => {
    let s = 0;
    content.stages.forEach((st, i) => {
      if (p.grown >= st.growSec) s = i;
    });
    return s;
  };
  const isHealthy = (p: Plot) => p.planted && !p.wilted;

  const counts = () => {
    let healthy = 0;
    let big = 0;
    for (const p of plots.current) {
      if (!isHealthy(p)) continue;
      healthy++;
      if (stageOf(p) === lastStage) big++;
    }
    return { healthy, big };
  };
  const score = () => {
    const { healthy, big } = counts();
    const pts = (healthy - big) * content.pointsPerHealthy + big * content.pointsPerBigTree;
    return Math.max(0, Math.min(100, Math.round((100 * pts) / Math.max(1, content.targetPoints))));
  };

  // ---- time's up: report the score once (the round always runs the full time) ----
  useTimeUp(timeLeftMs, () => {
    setFinished(true);
    const { healthy, big } = counts();
    finish({ score: score(), detail: `${healthy} healthy trees (${big} big)` });
  });

  // ---- main loop: drain water, grow trees ----
  useAnimationFrame(!paused && !finished, (dt) => {
    time.current += dt;
    const ramp = Math.min(content.maxDrainMultiplier, 1 + content.drainRampPerSec * time.current);
    for (const p of plots.current) {
      if (!isHealthy(p)) continue;
      const level = content.thirstLevels[p.thirst];
      p.water -= (dt / Math.max(0.5, level.secondsToEmpty)) * ramp;
      if (p.water <= 0) {
        p.water = 0;
        p.wilted = true;
        p.reviveTapsLeft = content.reviveTaps;
      } else {
        p.grown += dt;
      }
    }
    reportProgress(score());
    setTick((n) => n + 1);
  });

  // ---- tapping a plot ----
  const tapPlot = (i: number) => {
    if (paused || finished) return;
    const p = plots.current[i];
    const t = time.current;
    if (!p.planted) {
      if (t < nextSeedAt.current) {
        p.shakeAt = t; // seed not ready yet
      } else {
        p.planted = true;
        p.water = 1;
        p.grown = 0;
        p.splashAt = t;
        nextSeedAt.current = t + content.plantCooldownSec;
      }
    } else if (p.wilted) {
      p.reviveTapsLeft--;
      p.splashAt = t;
      if (p.reviveTapsLeft <= 0) {
        p.wilted = false;
        p.water = content.reviveWater;
      }
    } else {
      p.water = 1;
      p.splashAt = t;
    }
    setTick((n) => n + 1);
  };

  // ---- drawing ----
  const t = time.current;
  const { healthy } = counts();
  const timeFrac = durationMs > 0 ? Math.max(0, Math.min(1, timeLeftMs / durationMs)) : 0;
  const seedWait = Math.max(0, nextSeedAt.current - t);
  const allPlanted = plots.current.every((p) => p.planted);
  const gap = 8;
  const cellW = (gridSize.w - gap * (content.columns - 1)) / content.columns;
  const cellH = (gridSize.h - gap * (content.rows - 1)) / content.rows;
  const emojiPx = Math.max(24, Math.min(cellW, cellH) * 0.42);

  return (
    <GameSurface style={{ background: 'linear-gradient(var(--sky), #d9f2c4)', fontFamily: 'var(--font)', color: 'var(--ink)' }}>
      <div style={styles.column}>
        {/* HUD: healthy count, score, timer */}
        <div style={styles.hudRow}>
          <span style={{ ...styles.chip, fontSize: 22 }}>
            🌳 {healthy} {content.healthyText}
          </span>
          <span style={styles.chip}>⭐ {score()}</span>
        </div>
        <div style={styles.timerTrack} aria-label="time left">
          <div style={{ ...styles.timerFill, transform: `scaleX(${timeFrac})` }} />
        </div>
        <div style={styles.rule}>{content.scoreRule}</div>

        {/* The field */}
        <div
          ref={gridRef}
          style={{
            ...styles.grid,
            gap,
            gridTemplateColumns: `repeat(${content.columns}, 1fr)`,
            gridTemplateRows: `repeat(${content.rows}, 1fr)`,
          }}
        >
          {plots.current.map((p, i) => (
            <PlotCell key={i} plot={p} index={i} t={t} emojiPx={emojiPx} stage={stageOf(p)} content={content} onTap={tapPlot} />
          ))}
        </div>

        {/* Seed status */}
        {!allPlanted && (
          <div style={{ ...styles.seedBar, background: seedWait <= 0 ? 'var(--sun)' : 'var(--card)' }}>
            {seedWait <= 0 ? content.seedReadyText : `${content.seedWaitText} ${Math.ceil(seedWait)}s`}
          </div>
        )}
      </div>

      {finished && (
        <div style={styles.doneWrap}>
          <div className="card" style={styles.doneCard}>
            <div style={{ fontSize: 32, fontWeight: 900 }}>{content.doneText}</div>
            <div>
              🌳 {healthy} {content.healthyText} · ⭐ {score()}
            </div>
          </div>
        </div>
      )}
    </GameSurface>
  );
}

// One plot: empty dirt, a growing tree with a water meter, or a wilted tree.
function PlotCell({
  plot: p,
  index,
  t,
  emojiPx,
  stage,
  content,
  onTap,
}: {
  plot: Plot;
  index: number;
  t: number;
  emojiPx: number;
  stage: number;
  content: VolunteerDayContent;
  onTap: (i: number) => void;
}) {
  const splashAge = (t - p.splashAt) / SPLASH_LIFE;
  const shaking = t - p.shakeAt < SHAKE_LIFE;
  const low = p.planted && !p.wilted && p.water < content.lowWater;
  const level = content.thirstLevels[p.thirst];

  let main: string;
  if (!p.planted) main = '';
  else if (p.wilted) main = content.wiltedEmoji;
  else main = content.stages[stage].emoji;

  // Small "grow" bounce right after planting / watering.
  const bounce = splashAge >= 0 && splashAge < 1 ? 1 + 0.15 * Math.sin(splashAge * Math.PI) : 1;
  // Low water: gentle droop wobble so it is noticeable without color.
  const wobble = low ? Math.sin(t * 8) * 6 : 0;

  return (
    <div
      onPointerDown={(e) => {
        e.preventDefault();
        onTap(index);
      }}
      style={{
        ...styles.cell,
        background: p.wilted ? '#c9c2b8' : p.planted ? '#a9784f' : '#c99a6b',
        borderStyle: p.planted ? 'solid' : 'dashed',
        transform: shaking ? `translateX(${Math.sin(t * 70) * 5}px)` : undefined,
      }}
      aria-label={
        !p.planted ? content.plantHereText : p.wilted ? 'Wilted tree' : `${content.stages[stage].label}, ${level.label}`
      }
    >
      {!p.planted && <div style={styles.plantHint}>➕<br />{content.plantHereText}</div>}

      {p.planted && (
        <>
          {/* thirst speed (top-left) */}
          <div style={styles.thirstBadge}>{level.icon}</div>

          {/* status mark (top-right) */}
          {p.wilted && <div style={{ ...styles.mark, background: 'var(--bad)', color: '#fff' }}>✗</div>}
          {low && <div style={{ ...styles.mark, background: 'var(--sun)' }}>!</div>}

          {/* the tree */}
          <div
            style={{
              fontSize: emojiPx,
              lineHeight: 1,
              filter: p.wilted ? 'grayscale(1)' : undefined,
              opacity: p.wilted ? 0.75 : 1,
              transform: `rotate(${p.wilted ? 25 : wobble}deg) scale(${bounce})`,
            }}
          >
            {main}
          </div>

          {/* bottom: water meter, or revive hint */}
          {p.wilted ? (
            <div style={styles.reviveText}>
              💦 {content.reviveText} {p.reviveTapsLeft}x
            </div>
          ) : (
            <div style={styles.meterTrack}>
              <div
                style={{
                  ...styles.meterFill,
                  transform: `scaleX(${p.water})`,
                  background: low ? 'repeating-linear-gradient(45deg, var(--bad) 0 6px, #ffb3a7 6px 12px)' : 'var(--sky)',
                }}
              />
              <span style={styles.meterLabel}>{low ? content.thirstyText : '💧'}</span>
            </div>
          )}
        </>
      )}

      {/* 💦 splash floating up after a tap */}
      {splashAge >= 0 && splashAge < 1 && (
        <div
          style={{
            ...styles.splash,
            fontSize: emojiPx * 0.6,
            opacity: 1 - splashAge,
            transform: `translate(-50%, ${-splashAge * 30}px)`,
          }}
        >
          💦
        </div>
      )}
    </div>
  );
}

const styles: Record<string, CSSProperties> = {
  column: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    flexDirection: 'column',
    padding: '10px 12px 12px',
    gap: 8,
  },
  hudRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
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
    flexShrink: 0,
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
  rule: { fontSize: 16, fontWeight: 700, textAlign: 'center', lineHeight: 1.2 },
  grid: { flex: 1, minHeight: 0, display: 'grid', touchAction: 'none' },
  cell: {
    position: 'relative',
    minHeight: 48,
    minWidth: 48,
    border: '3px solid var(--ink)',
    borderRadius: 16,
    boxShadow: '0 4px 0 var(--ink)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    cursor: 'pointer',
    touchAction: 'none',
  },
  plantHint: { fontSize: 16, fontWeight: 800, textAlign: 'center', color: 'var(--ink)', opacity: 0.75, lineHeight: 1.2 },
  thirstBadge: {
    position: 'absolute',
    top: 3,
    left: 4,
    fontSize: 14,
    letterSpacing: -3,
    background: 'rgba(255,255,255,0.8)',
    borderRadius: 999,
    padding: '0 6px 0 2px',
    pointerEvents: 'none',
  },
  mark: {
    position: 'absolute',
    top: 3,
    right: 4,
    width: 26,
    height: 26,
    borderRadius: '50%',
    border: '2px solid var(--ink)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: 900,
    fontSize: 16,
    pointerEvents: 'none',
  },
  meterTrack: {
    position: 'absolute',
    left: 6,
    right: 6,
    bottom: 5,
    height: 24,
    border: '2px solid var(--ink)',
    borderRadius: 999,
    background: '#fff',
    overflow: 'hidden',
    pointerEvents: 'none',
  },
  meterFill: { position: 'absolute', inset: 0, transformOrigin: 'left center' },
  meterLabel: {
    position: 'absolute',
    inset: 0,
    fontSize: 16,
    fontWeight: 900,
    lineHeight: '20px',
    textAlign: 'center',
  },
  reviveText: {
    position: 'absolute',
    left: 4,
    right: 4,
    bottom: 4,
    fontSize: 16,
    fontWeight: 900,
    textAlign: 'center',
    background: 'var(--card)',
    border: '2px solid var(--ink)',
    borderRadius: 999,
    pointerEvents: 'none',
  },
  splash: { position: 'absolute', left: '50%', top: '8%', pointerEvents: 'none' },
  seedBar: {
    flexShrink: 0,
    textAlign: 'center',
    fontWeight: 900,
    fontSize: 18,
    padding: '8px 12px',
    border: '3px solid var(--ink)',
    borderRadius: 999,
    boxShadow: '0 3px 0 var(--ink)',
  },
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
