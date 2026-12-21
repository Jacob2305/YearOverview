import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import type { RoundProps } from '../types';
import type { FnbsDashContent } from './content';
import { GameSurface } from '../../ui/GameSurface';
import { makeRng } from '../../ui/rng';
import { useAnimationFrame, useFinishOnce, useProgress, useTimeUp } from '../../ui/hooks';

// One thing on the road, placed at a fixed distance (meters) in one lane.
interface Thing {
  id: number;
  d: number; // meters from the start where it sits
  lane: number; // 0, 1, 2
  pickup: boolean;
  index: number; // which entry in content.obstacles / content.pickups
  done: boolean; // already passed / hit / collected
  hit: boolean; // the runner touched it
}

// A floating "+2 min" style label.
interface Popup {
  id: number;
  text: string;
  good: boolean;
  lane: number;
  born: number; // game time in seconds
}

const LANES = 3;
const HUD_SPACE = 150; // px at the top hidden behind the HUD
const RUNNER_FROM_BOTTOM = 110; // px from bottom to runner center
const POPUP_LIFE = 0.9;
const SWIPE_PX = 30;

// Build the whole obstacle course up front from the seed (same for every team).
function buildCourse(content: FnbsDashContent, seed: string): Thing[] {
  const rng = makeRng(seed + ':fnbs');
  const out: Thing[] = [];
  let id = 1;
  let d = content.firstObstacleAt;
  const end = content.totalDistance - 25; // leave a clear sprint to the finish
  while (d < end) {
    const p = d / content.totalDistance;
    const lanes = rng.shuffle([0, 1, 2]);
    const doubleChance = content.startDoubleChance + (content.endDoubleChance - content.startDoubleChance) * p;
    const blocked = rng.next() < doubleChance ? 2 : 1; // never all 3 lanes
    for (let i = 0; i < blocked; i++) {
      out.push({ id: id++, d, lane: lanes[i], pickup: false, index: rng.int(0, content.obstacles.length - 1), done: false, hit: false });
    }
    if (content.pickups.length > 0 && rng.next() < content.pickupChance) {
      out.push({ id: id++, d, lane: lanes[blocked], pickup: true, index: rng.int(0, content.pickups.length - 1), done: false, hit: false });
    }
    d += content.startGap + (content.minGap - content.startGap) * p + rng.next() * 4;
  }
  return out;
}

export function Game({ content, seed, durationMs, timeLeftMs, paused, onProgress, onFinish }: RoundProps<FnbsDashContent>) {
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

  // ---- per-frame state in refs ----
  const [course] = useState(() => buildCourse(content, seed)); // built once per game
  const time = useRef(0); // game seconds
  const dist = useRef(0); // meters run
  const lane = useRef(1); // runner lane (start in the middle)
  const visLane = useRef(1); // drawn lane, slides smoothly toward `lane`
  const hits = useRef(0);
  const greens = useRef(0);
  const stumbleUntil = useRef(-1);
  const boostUntil = useRef(-1);
  const popups = useRef<Popup[]>([]);
  const nextId = useRef(1);
  const arrivedAt = useRef<number | null>(null); // story minutes at arrival

  const [finished, setFinished] = useState<'arrived' | 'timeup' | null>(null);
  const [, setTick] = useState(0);

  const { finish } = useFinishOnce(onFinish);
  const reportProgress = useProgress(onProgress);

  // ---- story clock + scoring ----
  const progress = () => Math.min(1, dist.current / content.totalDistance);
  // Story minutes after the start: driven by distance and hits, not real time.
  const clockMin = () =>
    Math.max(0, progress() * content.runMinutes + hits.current * content.hitPenaltyMin - greens.current * content.greenLightBonusMin);
  const arrivalScore = (m: number) => {
    const c = content;
    let s: number;
    if (m <= c.perfectBy) s = c.perfectScore;
    else if (m <= c.okBy) s = c.perfectScore + ((c.okScore - c.perfectScore) * (m - c.perfectBy)) / (c.okBy - c.perfectBy);
    else if (m <= c.lateBy) s = c.okScore + ((c.lateScore - c.okScore) * (m - c.okBy)) / (c.lateBy - c.okBy);
    else s = c.lateScore;
    return Math.round(Math.max(0, Math.min(100, s)));
  };
  const partialScore = () => Math.round(Math.max(0, Math.min(100, content.partialMax * progress())));
  // What you'd score if you kept running clean from here (shown in the HUD).
  const paceScore = () => arrivalScore(clockMin() + (1 - progress()) * content.runMinutes);

  const formatClock = (m: number) => {
    const total = content.startHour * 60 + content.startMinute + Math.floor(m);
    const h = Math.floor(total / 60) % 12 || 12;
    const mm = String(total % 60).padStart(2, '0');
    return `${h}:${mm} PM`;
  };

  // ---- time's up: partial credit ----
  useTimeUp(timeLeftMs, () => {
    if (finished) return;
    setFinished('timeup');
    finish({ score: partialScore(), detail: `${Math.round(progress() * 100)}% of the way, ${hits.current} bumps` });
  });

  const addPopup = (text: string, good: boolean, ln: number) =>
    popups.current.push({ id: nextId.current++, text, good, lane: ln, born: time.current });

  // ---- main loop ----
  useAnimationFrame(!paused && !finished, (dt) => {
    time.current += dt;
    const t = time.current;

    // Speed ramps up with distance; stumbles slow you, scooters speed you up.
    let speed = content.startSpeed + (content.maxSpeed - content.startSpeed) * progress();
    if (t < stumbleUntil.current) speed *= content.stumbleSpeedFactor;
    else if (t < boostUntil.current) speed *= content.boostSpeedFactor;
    const prev = dist.current;
    dist.current = Math.min(content.totalDistance, dist.current + speed * dt);

    // Resolve everything the runner just reached.
    for (const th of course) {
      if (th.done || th.d > dist.current) continue;
      if (th.d < prev - 1) {
        th.done = true;
        continue;
      }
      th.done = true;
      if (th.lane !== lane.current) continue;
      th.hit = true;
      if (!th.pickup) {
        hits.current++;
        stumbleUntil.current = t + content.stumbleSec;
        addPopup(content.hitText.replace('{n}', String(content.hitPenaltyMin)), false, th.lane);
      } else if (content.pickups[th.index].effect === 'time') {
        greens.current++;
        addPopup(content.greenText.replace('{n}', String(content.greenLightBonusMin)), true, th.lane);
      } else {
        boostUntil.current = t + content.boostSec;
        addPopup(content.boostText, true, th.lane);
      }
    }
    popups.current = popups.current.filter((p) => t - p.born < POPUP_LIFE);
    visLane.current += (lane.current - visLane.current) * Math.min(1, dt * 18);

    // Arrived at FNBS: finish early.
    if (dist.current >= content.totalDistance) {
      const m = clockMin();
      arrivedAt.current = m;
      setFinished('arrived');
      finish({ score: arrivalScore(m), detail: `Arrived ${formatClock(m)}, ${hits.current} bumps` });
    }

    reportProgress(progress() * 100);
    setTick((n) => n + 1);
  });

  // ---- input: tap left/right half, or swipe ----
  const press = useRef<{ x: number; y: number; used: boolean } | null>(null);
  const moveLane = (dir: -1 | 1) => {
    lane.current = Math.max(0, Math.min(LANES - 1, lane.current + dir));
  };
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (paused || finished) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    press.current = { x: e.clientX, y: e.clientY, used: false };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const p = press.current;
    if (!p || p.used || paused || finished) return;
    const dx = e.clientX - p.x;
    if (Math.abs(dx) > SWIPE_PX) {
      p.used = true; // a swipe counts once
      moveLane(dx < 0 ? -1 : 1);
    }
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const p = press.current;
    press.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    if (!p || p.used || paused || finished || e.type === 'pointercancel') return;
    const rect = e.currentTarget.getBoundingClientRect();
    moveLane(e.clientX - rect.left < rect.width / 2 ? -1 : 1);
  };

  // ---- drawing ----
  const t = time.current;
  const roadW = Math.min(size.w * 0.92, 380);
  const roadLeft = (size.w - roadW) / 2;
  const laneW = roadW / LANES;
  const laneX = (ln: number) => roadLeft + laneW * (ln + 0.5);
  const runnerY = size.h - RUNNER_FROM_BOTTOM;
  const pxPerM = Math.max(1, (runnerY - HUD_SPACE + 40) / content.viewAheadMeters);
  const yOf = (d: number) => runnerY - (d - dist.current) * pxPerM;
  const thingPx = Math.min(laneW * 0.62, 72);

  const stumbling = t < stumbleUntil.current;
  const boosting = t < boostUntil.current;
  const timeFrac = durationMs > 0 ? Math.max(0, Math.min(1, timeLeftMs / durationMs)) : 0;
  const prog = progress();
  const clock = arrivedAt.current ?? clockMin();
  const lateNow = clock > content.perfectBy;
  const dashOffset = (dist.current * pxPerM) % 80;
  const finishY = yOf(content.totalDistance);

  return (
    <GameSurface style={{ background: '#8fcf6b', fontFamily: 'var(--font)', color: 'var(--ink)' }}>
      {/* Road + play area (tap anywhere) */}
      <div
        ref={areaRef}
        style={styles.area}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div style={{ ...styles.road, left: roadLeft, width: roadW }}>
          {/* scrolling lane dashes */}
          {[1, 2].map((i) => (
            <div
              key={i}
              style={{
                ...styles.laneLine,
                left: laneW * i - 3,
                backgroundPositionY: `${dashOffset}px`,
              }}
            />
          ))}
        </div>

        {/* FNBS finish banner */}
        {finishY > -80 && finishY < size.h && (
          <div style={{ ...styles.finish, left: roadLeft - 4, width: roadW + 8, transform: `translateY(${finishY - 60}px)` }}>
            <span style={{ fontSize: 34 }}>{content.finishEmoji}</span>
            <span style={{ fontWeight: 900, fontSize: 22 }}>{content.finishLabel}</span>
          </div>
        )}

        {/* obstacles and pickups */}
        {course.map((th) => {
          if (th.hit && th.pickup) return null; // collected
          const y = yOf(th.d);
          if (y < HUD_SPACE - 120 || y > size.h + 60) return null;
          const item = th.pickup ? content.pickups[th.index] : content.obstacles[th.index];
          const knocked = th.hit && !th.pickup;
          return (
            <div
              key={th.id}
              style={{
                ...styles.thing,
                width: thingPx,
                height: thingPx,
                background: th.pickup ? '#d9ffd0' : 'var(--card)',
                borderStyle: th.pickup ? 'dashed' : 'solid',
                opacity: knocked ? 0.45 : 1,
                transform: `translate(${laneX(th.lane) - thingPx / 2}px, ${y - thingPx / 2}px) rotate(${knocked ? 25 : 0}deg)`,
              }}
              aria-label={item.label}
            >
              <span style={{ fontSize: thingPx * 0.6, lineHeight: 1 }}>{item.emoji}</span>
              {item.tag && (
                <span style={{ ...styles.tag, background: th.pickup ? 'var(--good)' : 'var(--bad)' }}>{item.tag}</span>
              )}
            </div>
          );
        })}

        {/* runner */}
        <div
          style={{
            ...styles.runner,
            width: thingPx * 1.1,
            height: thingPx * 1.1,
            transform: `translate(${laneX(visLane.current) - (thingPx * 1.1) / 2 + (stumbling ? Math.sin(t * 50) * 6 : 0)}px, ${
              runnerY - (thingPx * 1.1) / 2 - Math.abs(Math.sin(t * 14)) * 6
            }px) rotate(${stumbling ? -30 : 0}deg)`,
          }}
        >
          <span style={{ fontSize: thingPx * 0.85, lineHeight: 1, display: 'inline-block', transform: 'scaleX(-1)' }}>{content.runnerEmoji}</span>
          {stumbling && <span style={styles.runnerFace}>😵</span>}
          {boosting && !stumbling && <span style={styles.runnerFace}>🛴</span>}
        </div>

        {/* popups */}
        {popups.current.map((p) => {
          const age = (t - p.born) / POPUP_LIFE;
          return (
            <div
              key={p.id}
              style={{
                ...styles.popup,
                background: p.good ? 'var(--card)' : 'var(--ink)',
                color: p.good ? 'var(--ink)' : 'var(--card)',
                opacity: 1 - age,
                transform: `translate(-50%, 0) translate(${laneX(p.lane)}px, ${runnerY - thingPx - 20 - age * 60}px)`,
              }}
            >
              {p.text}
            </div>
          );
        })}

        {/* tap hints */}
        <div style={{ ...styles.hint, left: 8 }}>{content.leftHint}</div>
        <div style={{ ...styles.hint, right: 8 }}>{content.rightHint}</div>
      </div>

      {/* HUD: clock, pace score, distance bar, timer */}
      <div style={styles.hud}>
        <div style={styles.hudRow}>
          <span style={{ ...styles.chip, background: lateNow ? '#ffd2c8' : 'var(--card)' }}>
            🕖 {formatClock(clock)} {lateNow ? '⚠' : '✓'}
          </span>
          <span style={styles.chip}>⭐ {finished === 'timeup' ? partialScore() : finished === 'arrived' ? arrivalScore(clock) : paceScore()}</span>
        </div>
        <div style={styles.distRow}>
          <div style={styles.distTrack} aria-label="distance to FNBS">
            <div style={{ ...styles.distFill, transform: `scaleX(${prog})` }} />
            <span style={{ ...styles.distRunner, left: `calc(${prog * 100}% - 14px)` }}>{content.runnerEmoji}</span>
          </div>
          <span style={{ fontSize: 22 }}>{content.finishEmoji}</span>
        </div>
        <div style={styles.timerTrack} aria-label="time left">
          <div style={{ ...styles.timerFill, transform: `scaleX(${timeFrac})` }} />
        </div>
      </div>

      {finished && (
        <div style={styles.doneWrap}>
          <div className="card" style={styles.doneCard}>
            <div style={{ fontSize: 28, fontWeight: 900 }}>{finished === 'arrived' ? content.doneText : content.timeUpText}</div>
            {finished === 'arrived' ? (
              <div>
                Arrived {formatClock(clock)} · {arrivalScore(clock)} pts
              </div>
            ) : (
              <div>
                {Math.round(prog * 100)}% of the way · {partialScore()} pts
              </div>
            )}
            <div className="muted">{hits.current} bumps</div>
          </div>
        </div>
      )}
    </GameSurface>
  );
}

const styles: Record<string, CSSProperties> = {
  hud: { position: 'absolute', top: 0, left: 0, right: 0, padding: '10px 12px 8px', zIndex: 2, pointerEvents: 'none' },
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
  distRow: { display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 },
  distTrack: {
    position: 'relative',
    flex: 1,
    height: 20,
    border: '3px solid var(--ink)',
    borderRadius: 999,
    background: 'var(--card)',
  },
  distFill: { height: '100%', borderRadius: 999, background: 'var(--sky)', transformOrigin: 'left center' },
  distRunner: { position: 'absolute', top: -8, fontSize: 22, transform: 'scaleX(-1)' },
  timerTrack: { height: 14, border: '3px solid var(--ink)', borderRadius: 999, background: 'var(--card)', overflow: 'hidden' },
  timerFill: { height: '100%', background: 'var(--sun)', transformOrigin: 'left center', transition: 'transform 0.25s linear' },
  area: { position: 'absolute', inset: 0, touchAction: 'none', cursor: 'pointer' },
  road: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    background: 'var(--road)',
    borderLeft: '4px solid var(--ink)',
    borderRight: '4px solid var(--ink)',
  },
  laneLine: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 6,
    backgroundImage: 'repeating-linear-gradient(to bottom, #fff 0 40px, transparent 40px 80px)',
    opacity: 0.8,
  },
  finish: {
    position: 'absolute',
    top: 0,
    height: 60,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    background: 'repeating-linear-gradient(45deg, #fff 0 14px, #ffe27a 14px 28px)',
    border: '4px solid var(--ink)',
    borderRadius: 12,
    pointerEvents: 'none',
  },
  thing: {
    position: 'absolute',
    left: 0,
    top: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    border: '3px solid var(--ink)',
    borderRadius: 14,
    boxShadow: '0 3px 0 var(--ink)',
    willChange: 'transform',
    pointerEvents: 'none',
  },
  tag: {
    position: 'absolute',
    bottom: -12,
    left: '50%',
    transform: 'translateX(-50%)',
    color: '#fff',
    fontSize: 12,
    fontWeight: 900,
    padding: '1px 6px',
    borderRadius: 6,
    border: '2px solid var(--ink)',
    whiteSpace: 'nowrap',
  },
  runner: {
    position: 'absolute',
    left: 0,
    top: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'var(--sun)',
    border: '3px solid var(--ink)',
    borderRadius: '50%',
    boxShadow: '0 4px 0 var(--ink)',
    willChange: 'transform',
    pointerEvents: 'none',
  },
  runnerFace: { position: 'absolute', top: -18, right: -14, fontSize: 26 },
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
    zIndex: 1,
  },
  hint: {
    position: 'absolute',
    bottom: 14,
    padding: '4px 10px',
    borderRadius: 999,
    background: 'rgba(255,255,255,0.75)',
    border: '2px solid var(--ink)',
    fontSize: 16,
    fontWeight: 800,
    pointerEvents: 'none',
  },
  doneWrap: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'rgba(43, 33, 24, 0.35)',
    zIndex: 3,
    padding: 16,
  },
  doneCard: { textAlign: 'center', fontSize: 20 },
};
