import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { RoundProps } from '../types';
import type { YwcContent, ZoomPhoto } from './content';
import { GameSurface } from '../../ui/GameSurface';
import { makeRng } from '../../ui/rng';
import { useAnimationFrame, useFinishOnce, useProgress, useTimeUp } from '../../ui/hooks';

// How one photo went.
interface PhotoResult {
  correct: boolean;
  points: number;
}

type Phase = 'zoom' | 'reveal';

const FLASH_LIFE = 0.6; // seconds the "✗ Nope" flash stays

export function Game({ content, seed, durationMs, timeLeftMs, paused, onProgress, onFinish }: RoundProps<YwcContent>) {
  const photos = content.photos;
  const total = photos.length;

  // ---- seeded setup: same choice order and focus points for every team ----
  const plan = useMemo(() => {
    const rng = makeRng(seed + ':ywc');
    return photos.map((p) => ({
      choices: rng.shuffle(p.choices),
      // Use the focus from content, or a seeded random spot near the middle.
      focus: p.focus ?? { x: 0.3 + rng.next() * 0.4, y: 0.3 + rng.next() * 0.4 },
    }));
  }, [photos, seed]);

  // ---- measure the space for the square photo frame ----
  const frameWrapRef = useRef<HTMLDivElement>(null);
  const [side, setSide] = useState(300);
  useEffect(() => {
    const el = frameWrapRef.current;
    if (!el) return;
    const measure = () => setSide(Math.max(120, Math.min(el.clientWidth, el.clientHeight)));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // ---- per-frame state in refs ----
  const index = useRef(0); // which photo
  const phase = useRef<Phase>('zoom');
  const phaseTime = useRef(0); // seconds since this phase started (game time)
  const lockUntil = useRef(-1); // buttons locked until this phaseTime
  const flashUntil = useRef(-1);
  const wrongPicks = useRef<Set<string>>(new Set());
  const results = useRef<PhotoResult[]>([]);

  const [failedImages, setFailedImages] = useState<Set<number>>(new Set());
  const [finished, setFinished] = useState(false);
  const [, setTick] = useState(0);

  const { finish } = useFinishOnce(onFinish);
  const reportProgress = useProgress(onProgress);

  // ---- scoring ----
  const maxTotal = Math.max(1, total * content.maxPoints);
  const earned = () => results.current.reduce((s, r) => s + r.points, 0);
  const score = () => Math.max(0, Math.min(100, Math.round((earned() / maxTotal) * 100)));
  const correctCount = () => results.current.filter((r) => r.correct).length;
  const detail = () => `${correctCount()} of ${total} correct`;

  // 0 = fully zoomed in, 1 = fully zoomed out. Zoom starts after the grace time.
  const zoomProgress = () =>
    Math.max(0, Math.min(1, (phaseTime.current - content.graceSeconds) / Math.max(0.1, content.zoomSeconds)));
  // Points a correct tap would earn right now.
  const pointsNow = () => {
    const remaining = 1 - zoomProgress();
    const base = content.minPoints + (content.maxPoints - content.minPoints) * remaining;
    return Math.max(0, Math.round(base - content.wrongPenalty * wrongPicks.current.size));
  };

  const endGame = () => {
    setFinished(true);
    finish({ score: score(), detail: detail() });
  };

  useTimeUp(timeLeftMs, () => {
    if (!finished) endGame();
  });

  // Finish the current photo and show the full picture + answer.
  const reveal = (result: PhotoResult) => {
    results.current.push(result);
    phase.current = 'reveal';
    phaseTime.current = 0;
    reportProgress(score());
  };

  // ---- main loop ----
  useAnimationFrame(!paused && !finished, (dt) => {
    phaseTime.current += dt;
    const t = phaseTime.current;
    if (phase.current === 'zoom') {
      // Too slow: skip with 0 points.
      if (t >= content.graceSeconds + content.zoomSeconds + content.holdSeconds) {
        reveal({ correct: false, points: 0 });
      }
    } else if (t >= content.revealSeconds) {
      // Next photo, or done.
      if (index.current + 1 >= total) {
        endGame();
      } else {
        index.current++;
        phase.current = 'zoom';
        phaseTime.current = 0;
        lockUntil.current = -1;
        flashUntil.current = -1;
        wrongPicks.current = new Set();
      }
    }
    setTick((n) => n + 1);
  });

  // ---- answering ----
  const photo: ZoomPhoto | undefined = photos[index.current];
  const locked = phaseTime.current < lockUntil.current;
  const canAnswer = !paused && !finished && phase.current === 'zoom' && !locked;

  const pick = (choice: string) => {
    if (!canAnswer || !photo || wrongPicks.current.has(choice)) return;
    if (choice === photo.answer) {
      reveal({ correct: true, points: pointsNow() });
    } else {
      wrongPicks.current.add(choice);
      lockUntil.current = phaseTime.current + content.lockoutSeconds;
      flashUntil.current = phaseTime.current + FLASH_LIFE;
    }
    setTick((n) => n + 1);
  };

  // ---- drawing ----
  const timeFrac = durationMs > 0 ? Math.max(0, Math.min(1, timeLeftMs / durationMs)) : 0;
  const revealing = phase.current === 'reveal';
  const lastResult = results.current[results.current.length - 1];
  const focus = plan[index.current]?.focus ?? { x: 0.5, y: 0.5 };

  // Zoom in "log space" so it feels like a steady zoom: startZoom -> 1.
  const scale = revealing ? 1 : Math.pow(Math.max(1, content.startZoom), 1 - zoomProgress());
  // Put the focus point in the middle of the frame, but never show past the photo's edges.
  // Percent values are of the frame size (translate happens before scale, origin top-left).
  const clampPct = (v: number) => Math.max((1 - scale) * 100, Math.min(0, v));
  const tx = clampPct((0.5 - scale * focus.x) * 100);
  const ty = clampPct((0.5 - scale * focus.y) * 100);
  const flashing = phaseTime.current < flashUntil.current && !revealing;

  return (
    <GameSurface style={{ background: 'linear-gradient(var(--bg), #ffe1b8)', fontFamily: 'var(--font)', color: 'var(--ink)' }}>
      <div style={styles.column}>
        {/* HUD: score, photo count, timer */}
        <div>
          <div style={styles.hudRow}>
            <span style={styles.chip}>⭐ Score {score()}</span>
            <span style={styles.chip}>
              📷 {Math.min(index.current + 1, total)}/{total}
            </span>
          </div>
          <div style={styles.timerTrack} aria-label="time left">
            <div style={{ ...styles.timerFill, transform: `scaleX(${timeFrac})` }} />
          </div>
        </div>

        <div style={styles.question}>{content.questionText}</div>

        {/* Photo frame (square, as big as fits) */}
        <div ref={frameWrapRef} style={styles.frameWrap}>
          {photo && (
            <div style={{ ...styles.frame, width: side, height: side }}>
              <div
                style={{
                  ...styles.zoomLayer,
                  transform: `translate(${tx}%, ${ty}%) scale(${scale})`,
                  transition: revealing ? 'transform 0.45s ease-out' : 'none',
                }}
              >
                <PhotoView
                  photo={photo}
                  side={side}
                  failed={failedImages.has(index.current)}
                  onError={() => {
                    const i = index.current;
                    setFailedImages((s) => new Set(s).add(i));
                  }}
                />
              </div>

              {/* Points still on offer */}
              {!revealing && (
                <span style={{ ...styles.chip, ...styles.pointsChip }}>+{pointsNow()}</span>
              )}

              {flashing && <div style={styles.flash}>{content.wrongText}</div>}

              {/* Result banner after each photo */}
              {revealing && lastResult && (
                <div
                  style={{
                    ...styles.banner,
                    background: lastResult.correct ? 'var(--good)' : 'var(--bad)',
                  }}
                >
                  <div style={{ fontSize: 22 }}>
                    {/* Only a timeout ends a photo without a correct answer */}
                    {lastResult.correct ? `${content.correctText} +${lastResult.points}` : content.skippedText}
                  </div>
                  <div>
                    {content.answerPrefix} <b>{photo.answer}</b>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Answer buttons: 2 x 2 */}
        <div style={styles.grid}>
          {(plan[index.current]?.choices ?? []).map((choice) => {
            const wrong = wrongPicks.current.has(choice);
            const isAnswer = choice === photo?.answer;
            const showRight = revealing && isAnswer;
            let bg = 'var(--card)';
            if (wrong) bg = 'var(--bad)';
            if (showRight) bg = 'var(--good)';
            return (
              <button
                key={choice}
                type="button"
                className="secondary"
                disabled={!canAnswer || wrong}
                onClick={() => pick(choice)}
                style={{
                  ...styles.answer,
                  background: bg,
                  color: wrong ? '#fff' : 'var(--ink)',
                  textDecoration: wrong ? 'line-through' : 'none',
                  opacity: wrong || showRight || canAnswer ? 1 : 0.6,
                }}
              >
                {wrong ? '✗ ' : showRight ? '✓ ' : ''}
                {choice}
              </button>
            );
          })}
        </div>
        <div style={styles.hint}>{locked && !revealing ? `${content.lockedText}` : '\u00a0'}</div>
      </div>

      {finished && (
        <div style={styles.doneWrap}>
          <div className="card" style={styles.doneCard}>
            <div style={{ fontSize: 32, fontWeight: 900 }}>{content.doneText}</div>
            <div>{detail()}</div>
          </div>
        </div>
      )}
    </GameSurface>
  );
}

// A real photo, or (when empty / broken) a big emoji placeholder scene.
export function PhotoView({
  photo,
  side,
  failed,
  onError,
}: {
  photo: ZoomPhoto;
  side: number;
  failed: boolean;
  onError?: () => void;
}) {
  if (photo.photo && !failed) {
    return <img src={photo.photo} alt="" draggable={false} onError={onError} style={styles.img} />;
  }
  return (
    <div
      style={{
        ...styles.placeholder,
        background: `radial-gradient(circle at 50% 45%, #fff 0 20%, ${photo.placeholderBg} 70%)`,
      }}
    >
      <span style={{ fontSize: side * 0.72, lineHeight: 1 }}>{photo.placeholderEmoji}</span>
    </div>
  );
}

const styles: Record<string, CSSProperties> = {
  column: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    flexDirection: 'column',
    padding: '10px 12px 8px',
    gap: 8,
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
  question: { textAlign: 'center', fontSize: 20, fontWeight: 900 },
  frameWrap: {
    flex: 1,
    minHeight: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  frame: {
    position: 'relative',
    overflow: 'hidden',
    border: '4px solid var(--ink)',
    borderRadius: 16,
    boxShadow: '0 5px 0 var(--ink)',
    background: 'var(--card)',
  },
  zoomLayer: {
    position: 'absolute',
    inset: 0,
    transformOrigin: '0 0',
    pointerEvents: 'none',
  },
  img: { width: '100%', height: '100%', objectFit: 'cover', display: 'block' },
  placeholder: {
    width: '100%',
    height: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pointsChip: { position: 'absolute', top: 8, right: 8, fontSize: 16, padding: '2px 10px' },
  flash: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    transform: 'translate(-50%, -50%)',
    background: 'var(--ink)',
    color: 'var(--card)',
    borderRadius: 999,
    padding: '8px 18px',
    fontSize: 24,
    fontWeight: 900,
    whiteSpace: 'nowrap',
  },
  banner: {
    position: 'absolute',
    left: 8,
    right: 8,
    bottom: 8,
    padding: '8px 12px',
    border: '3px solid var(--ink)',
    borderRadius: 12,
    color: '#fff',
    fontSize: 18,
    fontWeight: 800,
    textAlign: 'center',
    textShadow: '0 1px 0 rgba(0,0,0,0.4)',
  },
  grid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 },
  answer: {
    minHeight: 60,
    fontSize: 20,
    padding: '8px 10px',
    overflowWrap: 'anywhere',
  },
  hint: { textAlign: 'center', fontSize: 16, fontWeight: 800, minHeight: 20 },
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
