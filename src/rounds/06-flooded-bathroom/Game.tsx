import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { RoundProps } from '../types';
import type { FloodedBathroomContent } from './content';
import { GameSurface } from '../../ui/GameSurface';
import { makeRng } from '../../ui/rng';
import { useAnimationFrame, useFinishOnce, useProgress, useTimeUp } from '../../ui/hooks';

// One pipe spot on the wall. A leak lives here until it is plugged.
interface Spot {
  leak: { big: boolean; hp: number; born: number } | null;
  plugUntil: number; // show the wrench until this game time
  hitAt: number; // last tap on a big leak (for a little shake)
}

interface Popup {
  id: number;
  text: string;
  spot: number;
  born: number;
}

const HUD_SPACE = 96; // px reserved at the top for the HUD
const METER_W = 44; // px for the water meter on the right
const POPUP_LIFE = 0.8;
const PLUG_LIFE = 0.5;
const FLOOD_FLASH = 1.4;

export function Game({ content, seed, durationMs, timeLeftMs, paused, onProgress, onFinish }: RoundProps<FloodedBathroomContent>) {
  // ---- container size ----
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

  const spotCount = content.cols * content.rows;

  // ---- per-frame state in refs ----
  const rng = useRef(makeRng(seed + ':bathroom'));
  const time = useRef(0);
  const nextSpawn = useRef(content.firstLeakAt);
  const spots = useRef<Spot[]>(Array.from({ length: spotCount }, () => ({ leak: null, plugUntil: -1, hitAt: -1 })));
  const level = useRef(content.startLevel);
  const points = useRef(0);
  const plugged = useRef(0);
  const floods = useRef(0);
  const floodAt = useRef(-99);
  const popups = useRef<Popup[]>([]);
  const nextId = useRef(1);

  const [finished, setFinished] = useState(false);
  const [, setTick] = useState(0);

  const { finish } = useFinishOnce(onFinish);
  const reportProgress = useProgress(onProgress);

  const score = () => {
    const raw = (100 * points.current) / Math.max(1, content.targetPoints) - floods.current * content.floodPenalty;
    return Math.max(0, Math.min(100, Math.round(raw)));
  };

  // ---- runs the full time; report at the end ----
  useTimeUp(timeLeftMs, () => {
    setFinished(true);
    finish({ score: score(), detail: `${plugged.current} leaks plugged, ${floods.current} floods` });
  });

  // ---- main loop ----
  useAnimationFrame(!paused && !finished, (dt) => {
    time.current += dt;
    const t = time.current;

    // Spawn leaks on a seeded schedule. Always use the rng the same way per spawn
    // so the sequence matches for every team.
    while (t >= nextSpawn.current) {
      const r = rng.current;
      const start = r.int(0, spotCount - 1);
      const bigChance = Math.min(content.maxBigChance, content.startBigChance + content.bigChanceUpPerSecond * nextSpawn.current);
      const big = r.next() < bigChance;
      // If that spot is busy, use the next free one.
      for (let k = 0; k < spotCount; k++) {
        const s = spots.current[(start + k) % spotCount];
        if (!s.leak) {
          s.leak = { big, hp: big ? 2 : 1, born: nextSpawn.current };
          break;
        }
      }
      const gap = Math.max(content.minSpawnEverySec, content.startSpawnEverySec - content.spawnSpeedUpPerSecond * nextSpawn.current);
      nextSpawn.current += gap;
    }

    // Water: open leaks raise it, no leaks lets it drain.
    let rise = 0;
    for (const s of spots.current) {
      if (s.leak) rise += content.risePerLeakPerSec * (s.leak.big ? content.bigLeakRiseFactor : 1);
    }
    level.current = rise > 0 ? level.current + rise * dt : Math.max(0, level.current - content.drainPerSec * dt);
    if (level.current >= 1) {
      floods.current++;
      floodAt.current = t;
      level.current = content.levelAfterFlood;
    }

    popups.current = popups.current.filter((p) => t - p.born < POPUP_LIFE);
    reportProgress(score());
    setTick((n) => n + 1);
  });

  // ---- tapping a leak ----
  const tapSpot = (i: number) => {
    if (paused || finished) return;
    const s = spots.current[i];
    if (!s.leak) return;
    s.leak.hp--;
    if (s.leak.hp > 0) {
      s.hitAt = time.current; // big leak: one more tap
      return;
    }
    points.current += s.leak.big ? content.pointsPerBigLeak : content.pointsPerLeak;
    plugged.current++;
    s.leak = null;
    s.plugUntil = time.current + PLUG_LIFE;
    popups.current.push({ id: nextId.current++, text: content.plugText, spot: i, born: time.current });
    setTick((n) => n + 1);
  };

  // ---- drawing ----
  const t = time.current;
  const gridLeft = 10;
  const gridTop = HUD_SPACE + 10;
  const gridW = size.w - gridLeft - METER_W - 14;
  const gridH = size.h - gridTop - 40;
  const cellW = gridW / content.cols;
  const cellH = gridH / content.rows;
  const spotPx = Math.max(56, Math.min(cellW, cellH) * 0.82);
  const spotCenter = (i: number) => ({
    x: gridLeft + cellW * ((i % content.cols) + 0.5),
    y: gridTop + cellH * (Math.floor(i / content.cols) + 0.5),
  });

  const waterPx = level.current * size.h;
  const waterTop = size.h - waterPx;
  const inDanger = level.current >= content.dangerLevel;
  const flooding = t - floodAt.current < FLOOD_FLASH;
  const timeFrac = durationMs > 0 ? Math.max(0, Math.min(1, timeLeftMs / durationMs)) : 0;
  const meterTop = gridTop;
  const meterH = size.h - meterTop - 20;

  return (
    <GameSurface style={styles.wall}>
      <div ref={areaRef} style={styles.area}>
        {/* pipe spots + leaks (above the water so they stay tappable) */}
        {spots.current.map((s, i) => {
          const c = spotCenter(i);
          const leak = s.leak;
          const wobble = leak ? 1 + Math.sin((t - leak.born) * 14 + i) * 0.08 : 1;
          const shake = t - s.hitAt < 0.25 ? Math.sin(t * 70) * 5 : 0;
          return (
            <button
              key={i}
              type="button"
              aria-label={leak ? (leak.big && leak.hp > 1 ? 'big leak' : 'leak') : 'pipe'}
              onPointerDown={(e) => {
                e.preventDefault();
                tapSpot(i);
              }}
              style={{
                ...styles.spot,
                width: spotPx,
                height: spotPx,
                transform: `translate(${c.x - spotPx / 2 + shake}px, ${c.y - spotPx / 2}px)`,
                background: leak ? '#d7f0ff' : '#c9ced6',
                borderStyle: leak ? 'solid' : 'dashed',
              }}
            >
              {leak ? (
                <>
                  <span style={{ fontSize: spotPx * (leak.big && leak.hp > 1 ? 0.62 : 0.5), transform: `scale(${wobble})`, display: 'inline-block' }}>
                    {leak.big && leak.hp > 1 ? content.bigLeakEmoji : content.leakEmoji}
                  </span>
                  {leak.big && leak.hp > 1 && <span style={styles.bigTag}>{content.bigLeakLabel}</span>}
                </>
              ) : t < s.plugUntil ? (
                <span style={{ fontSize: spotPx * 0.5 }}>{content.plugEmoji}</span>
              ) : (
                <span style={styles.bolt} />
              )}
            </button>
          );
        })}

        {/* popups */}
        {popups.current.map((p) => {
          const c = spotCenter(p.spot);
          const age = (t - p.born) / POPUP_LIFE;
          return (
            <div
              key={p.id}
              style={{ ...styles.popup, opacity: 1 - age, transform: `translate(-50%, 0) translate(${c.x}px, ${c.y - spotPx / 2 - 10 - age * 40}px)` }}
            >
              {content.plugEmoji} {p.text}
            </div>
          );
        })}

        {/* water, rising from the bottom (never blocks taps) */}
        <div style={{ ...styles.water, height: waterPx }}>
          <div style={{ ...styles.wave, backgroundPositionX: `${t * 40}px` }} />
        </div>
        {/* rubber duck floating on the surface */}
        <div
          style={{
            ...styles.duck,
            transform: `translate(${(0.5 + Math.sin(t * 0.5) * 0.35) * (size.w - METER_W) - 20}px, ${
              waterTop - 34 + Math.sin(t * 3) * 4
            }px) rotate(${Math.sin(t * 2) * 10}deg)`,
          }}
        >
          {content.duckEmoji}
        </div>

        {/* water meter with danger line */}
        <div style={{ ...styles.meter, top: meterTop, height: meterH, width: METER_W - 18 }}>
          <div style={{ ...styles.meterFill, height: `${Math.min(1, level.current) * 100}%`, background: inDanger ? '#e8553f' : '#3d9be9' }} />
          <div style={{ ...styles.dangerLine, bottom: `${content.dangerLevel * 100}%` }} />
        </div>
        <div style={{ ...styles.meterLabel, top: meterTop + 8 }}>{content.meterLabel}</div>

        {flooding && (
          <div style={styles.floodBanner}>
            🌊 {content.floodText.replace('{n}', String(content.floodPenalty))} 🌊
          </div>
        )}
      </div>

      {/* HUD */}
      <div style={styles.hud}>
        <div style={styles.hudRow}>
          <span style={styles.chip}>⭐ Score {score()}</span>
          <span style={{ ...styles.chip, background: inDanger ? '#ffd2c8' : 'var(--card)' }}>
            {content.plugEmoji} {plugged.current} &nbsp; 🌊 {floods.current}
            {inDanger ? ` ${content.dangerLabel}` : ''}
          </span>
        </div>
        <div style={styles.timerTrack} aria-label="time left">
          <div style={{ ...styles.timerFill, transform: `scaleX(${timeFrac})` }} />
        </div>
      </div>

      {finished && (
        <div style={styles.doneWrap}>
          <div className="card" style={styles.doneCard}>
            <div style={{ fontSize: 30, fontWeight: 900 }}>{content.doneText} {content.duckEmoji}</div>
            <div>
              {plugged.current} leaks plugged · {floods.current} floods
            </div>
            <div style={{ fontWeight: 900 }}>{score()} pts</div>
          </div>
        </div>
      )}
    </GameSurface>
  );
}

const styles: Record<string, CSSProperties> = {
  // light bathroom tiles drawn with two gradients
  wall: {
    fontFamily: 'var(--font)',
    color: 'var(--ink)',
    backgroundColor: '#eef6f8',
    backgroundImage:
      'linear-gradient(#cfdde2 2px, transparent 2px), linear-gradient(90deg, #cfdde2 2px, transparent 2px)',
    backgroundSize: '44px 44px',
  },
  area: { position: 'absolute', inset: 0, touchAction: 'none' },
  hud: { position: 'absolute', top: 0, left: 0, right: 0, padding: '10px 12px 8px', zIndex: 4, pointerEvents: 'none' },
  hudRow: { display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 8, flexWrap: 'wrap' },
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
  timerTrack: { height: 14, border: '3px solid var(--ink)', borderRadius: 999, background: 'var(--card)', overflow: 'hidden' },
  timerFill: { height: '100%', background: 'var(--sun)', transformOrigin: 'left center', transition: 'transform 0.25s linear' },
  spot: {
    position: 'absolute',
    left: 0,
    top: 0,
    padding: 0,
    minWidth: 0,
    minHeight: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    border: '4px solid var(--ink)',
    borderRadius: '50%',
    boxShadow: '0 4px 0 var(--ink)',
    zIndex: 2,
    touchAction: 'none',
  },
  bolt: {
    width: '34%',
    height: '34%',
    borderRadius: '50%',
    background: '#8d96a3',
    border: '3px solid var(--ink)',
  },
  bigTag: {
    position: 'absolute',
    top: -10,
    right: -10,
    background: 'var(--bad)',
    color: '#fff',
    border: '2px solid var(--ink)',
    borderRadius: 999,
    padding: '0 7px',
    fontSize: 16,
    fontWeight: 900,
  },
  popup: {
    position: 'absolute',
    left: 0,
    top: 0,
    padding: '2px 10px',
    borderRadius: 999,
    border: '2px solid var(--ink)',
    background: 'var(--card)',
    fontSize: 18,
    fontWeight: 900,
    whiteSpace: 'nowrap',
    pointerEvents: 'none',
    zIndex: 3,
  },
  water: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    background: 'rgba(61, 155, 233, 0.45)',
    pointerEvents: 'none',
    zIndex: 1,
  },
  // scalloped wave edge on top of the water
  wave: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: -14,
    height: 14,
    backgroundImage: 'radial-gradient(circle at 12px 0, transparent 11px, rgba(61, 155, 233, 0.45) 12px)',
    backgroundSize: '24px 14px',
    backgroundRepeat: 'repeat-x',
  },
  duck: { position: 'absolute', left: 0, top: 0, fontSize: 40, lineHeight: 1, pointerEvents: 'none', zIndex: 3 },
  meter: {
    position: 'absolute',
    right: 10,
    border: '3px solid var(--ink)',
    borderRadius: 999,
    background: 'var(--card)',
    overflow: 'hidden',
    zIndex: 2,
    pointerEvents: 'none',
  },
  meterFill: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  dangerLine: { position: 'absolute', left: 0, right: 0, height: 0, borderTop: '3px dashed var(--ink)' },
  meterLabel: {
    position: 'absolute',
    right: 14,
    writingMode: 'vertical-rl',
    fontSize: 16,
    fontWeight: 800,
    pointerEvents: 'none',
    zIndex: 3,
  },
  floodBanner: {
    position: 'absolute',
    left: '50%',
    top: '45%',
    transform: 'translate(-50%, -50%) rotate(-6deg)',
    background: 'var(--bad)',
    color: '#fff',
    border: '4px solid var(--ink)',
    borderRadius: 16,
    padding: '10px 18px',
    fontSize: 28,
    fontWeight: 900,
    whiteSpace: 'nowrap',
    zIndex: 3,
    pointerEvents: 'none',
  },
  doneWrap: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'rgba(43, 33, 24, 0.35)',
    zIndex: 5,
    padding: 16,
  },
  doneCard: { textAlign: 'center', fontSize: 20 },
};
