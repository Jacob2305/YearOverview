import { useMemo, useRef, useState, type CSSProperties } from 'react';
import type { RoundProps } from '../types';
import type { TorontoContent } from './content';
import { GameSurface } from '../../ui/GameSurface';
import { makeRng } from '../../ui/rng';
import { useAnimationFrame, useFinishOnce, useProgress, useTimeUp } from '../../ui/hooks';

type Phase = 'ready' | 'playing' | 'done';

export function Game({ content, seed, durationMs, timeLeftMs, paused, onProgress, onFinish }: RoundProps<TorontoContent>) {
  // Same seed -> same clue order for every team.
  const clues = useMemo(() => makeRng(seed).shuffle(content.clues), [seed, content.clues]);

  const [phase, setPhase] = useState<Phase>('ready');
  const [index, setIndex] = useState(0); // which clue is showing
  const [gotIt, setGotIt] = useState(0);
  const [skipped, setSkipped] = useState(0);
  const [doneReason, setDoneReason] = useState('');
  const cooldown = useRef(0); // seconds left before Skip works again (game time)
  const [, setTick] = useState(0);

  const { finish } = useFinishOnce(onFinish);
  const reportProgress = useProgress(onProgress);

  const target = Math.max(1, content.target);
  const scoreFor = (n: number) => Math.min(100, Math.round((n / target) * 100));
  const detailFor = (g: number, s: number) => `${g} guessed, ${s} skipped`;

  const endGame = (g: number, s: number, reason: string) => {
    setPhase('done');
    setDoneReason(reason);
    finish({ score: scoreFor(g), detail: detailFor(g, s) });
  };

  // Time's up: report what we have so far.
  useTimeUp(timeLeftMs, () => endGame(gotIt, skipped, ''));

  // Skip cooldown counts down only while the game is running (pauses freeze it).
  useAnimationFrame(!paused && phase === 'playing' && cooldown.current > 0, (dt) => {
    cooldown.current = Math.max(0, cooldown.current - dt);
    setTick((n) => n + 1);
  });

  const nextClue = (g: number, s: number) => {
    if (index + 1 >= clues.length) endGame(g, s, content.outOfCluesText);
    else setIndex(index + 1);
  };

  const onGotIt = () => {
    if (paused || phase !== 'playing') return;
    const g = gotIt + 1;
    setGotIt(g);
    reportProgress(scoreFor(g));
    nextClue(g, skipped);
  };

  const onSkip = () => {
    if (paused || phase !== 'playing' || cooldown.current > 0) return;
    const s = skipped + 1;
    setSkipped(s);
    cooldown.current = content.skipCooldownSec;
    setTick((n) => n + 1);
    nextClue(gotIt, s);
  };

  const clue = clues[index];
  const cat = clue ? content.categories[clue.category] : undefined;
  const timeFrac = durationMs > 0 ? Math.max(0, Math.min(1, timeLeftMs / durationMs)) : 0;
  const coolingDown = cooldown.current > 0;

  return (
    <GameSurface style={{ background: 'linear-gradient(var(--bg), var(--sky))', fontFamily: 'var(--font)', color: 'var(--ink)' }}>
      {/* HUD: score, counts, timer */}
      <div style={styles.hud}>
        <div style={styles.hudRow}>
          <span style={styles.chip}>⭐ Score {scoreFor(gotIt)}</span>
          <span style={styles.chip}>
            ✓ {gotIt} &nbsp; ⏭ {skipped}
          </span>
        </div>
        <div style={styles.timerTrack} aria-label="time left">
          <div style={{ ...styles.timerFill, transform: `scaleX(${timeFrac})` }} />
        </div>
      </div>

      {phase === 'ready' && (
        <div style={styles.center}>
          <div className="card" style={styles.readyCard}>
            <div style={{ fontSize: 56, lineHeight: 1 }}>🙈📱</div>
            <div style={{ fontSize: 36, fontWeight: 900 }}>{content.readyTitle}</div>
            <div style={{ fontSize: 22, fontWeight: 800 }}>{content.readyText}</div>
            <div style={{ fontSize: 17 }}>{content.readyHint}</div>
            <button style={styles.startBtn} onClick={() => !paused && setPhase('playing')}>
              {content.startText}
            </button>
          </div>
        </div>
      )}

      {phase !== 'ready' && clue && cat && (
        <>
          {/* The clue, as big as it fits */}
          <div style={styles.clueArea}>
            <div style={styles.catTag}>
              {cat.emoji} {cat.label}
            </div>
            <div key={index} style={styles.clueText}>
              {clue.text}
            </div>
            <div style={{ fontSize: 16, color: 'var(--muted)' }}>
              Clue {index + 1} of {clues.length}
            </div>
          </div>

          {/* Big buttons at the bottom, far apart */}
          <div style={styles.buttons}>
            <button
              className="secondary"
              style={{ ...styles.bigBtn, opacity: coolingDown ? 0.5 : 1 }}
              onClick={onSkip}
              disabled={coolingDown || paused || phase !== 'playing'}
            >
              {coolingDown ? `⏳ ${cooldown.current.toFixed(1)}s` : content.skipText}
            </button>
            <button
              style={{ ...styles.bigBtn, background: 'var(--good)', color: '#fff' }}
              onClick={onGotIt}
              disabled={paused || phase !== 'playing'}
            >
              {content.gotItText}
            </button>
          </div>
        </>
      )}

      {phase === 'done' && (
        <div style={styles.doneWrap}>
          <div className="card" style={styles.doneCard}>
            <div style={{ fontSize: 32, fontWeight: 900 }}>{content.doneText}</div>
            {doneReason && <div>{doneReason}</div>}
            <div>{detailFor(gotIt, skipped)}</div>
          </div>
        </div>
      )}
    </GameSurface>
  );
}

const styles: Record<string, CSSProperties> = {
  hud: { position: 'absolute', top: 0, left: 0, right: 0, padding: '10px 12px 8px', zIndex: 2 },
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
  center: {
    position: 'absolute',
    inset: '80px 0 0 0',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  readyCard: { textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 360 },
  startBtn: { minHeight: 72, fontSize: 26, fontWeight: 900, width: '100%' },
  clueArea: {
    position: 'absolute',
    top: 80,
    bottom: 120,
    left: 0,
    right: 0,
    padding: '0 16px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    textAlign: 'center',
  },
  catTag: {
    background: 'var(--card)',
    border: '3px solid var(--ink)',
    borderRadius: 999,
    padding: '4px 14px',
    fontSize: 20,
    fontWeight: 800,
  },
  clueText: {
    fontSize: 'clamp(36px, 12vw, 64px)',
    fontWeight: 900,
    lineHeight: 1.1,
    overflowWrap: 'break-word',
    maxWidth: '100%',
  },
  buttons: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 16,
    display: 'flex',
    justifyContent: 'space-between',
    gap: 40, // wide gap so you don't hit the wrong one
  },
  bigBtn: { flex: 1, minHeight: 80, fontSize: 22, fontWeight: 900, padding: '0 8px' },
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
