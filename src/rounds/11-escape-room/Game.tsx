import { useMemo, useRef, useState, type CSSProperties } from 'react';
import type { RoundProps } from '../types';
import type { EscapeRoomContent } from './content';
import { GameSurface } from '../../ui/GameSurface';
import { useAnimationFrame, useFinishOnce, useProgress, useTimeUp } from '../../ui/hooks';
import { makePuzzles, puzzleText, rememberSeed } from './puzzles';
import { PuzzleView } from './PuzzleView';

// Per-puzzle progress.
interface Status {
  solved: boolean;
  wrong: number;
  hint: boolean;
}

// Keyframes for the shake / pop / confetti (no global CSS needed).
const KEYFRAMES = `
@keyframes er-shake { 0%,100%{transform:translateX(0)} 20%{transform:translateX(-10px)} 40%{transform:translateX(10px)} 60%{transform:translateX(-6px)} 80%{transform:translateX(6px)} }
@keyframes er-pop { 0%{transform:scale(0.4)} 60%{transform:scale(1.25)} 100%{transform:scale(1)} }
@keyframes er-fly { 0%{transform:translate(0,0) scale(0.5);opacity:1} 100%{transform:translate(var(--dx),var(--dy)) scale(1.3);opacity:0} }
`;

export function Game({ content, seed, durationMs, timeLeftMs, paused, onProgress, onFinish }: RoundProps<EscapeRoomContent>) {
  const puzzles = useMemo(() => {
    rememberSeed(seed);
    return makePuzzles(content, seed);
  }, [content, seed]);

  const [status, setStatus] = useState<Status[]>(() => puzzles.map(() => ({ solved: false, wrong: 0, hint: false })));
  const [open, setOpen] = useState<number | null>(null); // which puzzle card is open
  const [hintConfirm, setHintConfirm] = useState(false); // first tap on Hint asks "Sure?"
  const [shakeKey, setShakeKey] = useState(0); // bump to replay the shake animation
  const [feedback, setFeedback] = useState<string | null>(null);
  const [finished, setFinished] = useState<null | 'open' | 'time'>(null);

  // Game time (seconds, stops while paused) for the wrong-guess cooldown.
  const time = useRef(0);
  const cooldownUntil = useRef(0);
  const [coolingDown, setCoolingDown] = useState(false);
  useAnimationFrame(!paused && !finished, (dt) => {
    time.current += dt;
    const cooling = time.current < cooldownUntil.current;
    if (cooling !== coolingDown) setCoolingDown(cooling);
  });

  const { finish } = useFinishOnce(onFinish);
  const reportProgress = useProgress(onProgress);

  // ---- scoring ----
  const digitPoints = (st: Status) =>
    st.solved
      ? Math.max(
          content.minPerDigit,
          content.pointsPerDigit - (st.hint ? content.hintCost : 0) - st.wrong * content.wrongPenalty,
        )
      : 0;
  const scoreOf = (list: Status[]) => Math.max(0, Math.min(100, list.reduce((sum, st) => sum + digitPoints(st), 0)));
  const detailOf = (list: Status[]) => {
    const solved = list.filter((st) => st.solved).length;
    const hints = list.filter((st) => st.hint).length;
    return `${solved} of ${list.length} digits, ${hints} hint${hints === 1 ? '' : 's'}`;
  };
  const score = scoreOf(status);
  const solvedCount = status.filter((st) => st.solved).length;

  useTimeUp(timeLeftMs, () => {
    if (finished) return;
    setFinished('time');
    setOpen(null);
    finish({ score: scoreOf(status), detail: detailOf(status) });
  });

  const locked = paused || !!finished;

  // ---- actions ----
  const openCard = (i: number) => {
    if (locked || status[i].solved) return;
    setOpen(i);
    setHintConfirm(false);
    setFeedback(null);
  };

  const guess = (digit: number) => {
    if (locked || open === null || coolingDown) return;
    const p = puzzles[open];
    const next = status.map((st) => ({ ...st }));
    if (digit === p.answer) {
      next[open].solved = true;
      setStatus(next);
      setOpen(null);
      setFeedback(null);
      const solved = next.filter((st) => st.solved).length;
      reportProgress((solved / next.length) * 100);
      if (solved === next.length) {
        setFinished('open');
        finish({ score: scoreOf(next), detail: detailOf(next) });
      }
    } else {
      next[open].wrong++;
      setStatus(next);
      setShakeKey((k) => k + 1);
      setFeedback(`✗ ${content.wrongText} −${content.wrongPenalty}`);
      cooldownUntil.current = time.current + content.wrongCooldownSec;
      setCoolingDown(true);
    }
  };

  const takeHint = () => {
    if (locked || open === null || status[open].hint) return;
    if (!hintConfirm) {
      setHintConfirm(true);
      return;
    }
    setStatus(status.map((st, i) => (i === open ? { ...st, hint: true } : st)));
    setHintConfirm(false);
  };

  // ---- drawing ----
  const timeFrac = durationMs > 0 ? Math.max(0, Math.min(1, timeLeftMs / durationMs)) : 0;
  const playState = paused ? 'paused' : 'running';
  const lockOpen = finished === 'open';
  const openPuzzle = open === null ? null : puzzles[open];
  const openText = openPuzzle ? puzzleText(content, openPuzzle) : null;

  return (
    <GameSurface style={{ background: 'linear-gradient(#e9e2f7, var(--bg))', fontFamily: 'var(--font)', color: 'var(--ink)' }}>
      <style>{KEYFRAMES}</style>
      <div style={styles.column}>
        {/* HUD: score, digits found, timer */}
        <div style={styles.hud}>
          <div style={styles.hudRow}>
            <span style={styles.chip}>⭐ Score {score}</span>
            <span style={styles.chip}>
              🔑 {solvedCount}/{puzzles.length}
            </span>
          </div>
          <div style={styles.timerTrack} aria-label="time left">
            <div style={{ ...styles.timerFill, transform: `scaleX(${timeFrac})` }} />
          </div>
        </div>

        {/* The lock: shackle + 4 digit slots (compact while a puzzle is open, to make room) */}
        <div style={{ ...styles.lockWrap, ...(open !== null ? { transform: 'scale(0.7)', margin: '-14px 0 -12px' } : null) }}>
          {open === null && <div
            style={{
              ...styles.shackle,
              transform: lockOpen ? 'translateY(-14px) rotate(-12deg)' : 'none',
            }}
          />}
          <div style={styles.lockBody}>
            {puzzles.map((p, i) => (
              <div
                key={i}
                style={{
                  ...styles.slot,
                  background: status[i].solved ? 'var(--good)' : 'var(--card)',
                  color: status[i].solved ? '#fff' : 'var(--muted)',
                  animation: status[i].solved ? 'er-pop 0.4s ease-out' : undefined,
                  animationPlayState: playState,
                }}
                aria-label={status[i].solved ? `digit ${i + 1}: ${p.answer}` : `digit ${i + 1}: unknown`}
              >
                {status[i].solved ? p.answer : '?'}
                {status[i].solved && <span style={styles.slotTick}>✓</span>}
              </div>
            ))}
          </div>
          {open === null && <div style={styles.lockLabel}>
            {lockOpen ? '🔓' : '🔒'} {content.lockLabel}
          </div>}
        </div>

        {/* Main area: either the 4 clue cards, or one open puzzle */}
        {openPuzzle && openText && open !== null ? (
          <div style={styles.panel}>
            <div style={styles.panelHeader}>
              <button className="secondary" style={styles.smallBtn} onClick={() => setOpen(null)} disabled={locked}>
                {content.backText}
              </button>
              <div style={styles.panelTitle}>
                {openText.icon} {open + 1}
              </div>
              <button
                style={{ ...styles.smallBtn, background: status[open].hint ? 'var(--card)' : 'var(--sun)' }}
                onClick={takeHint}
                disabled={locked || status[open].hint}
              >
                {hintConfirm ? `Sure? −${content.hintCost}` : content.hintText}
              </button>
            </div>

            <div style={styles.scroll}>
              <div style={styles.question}>{openText.question}</div>
              {status[open].hint && <div style={styles.hintBox}>💡 {openText.hint}</div>}
              <PuzzleView content={content} puzzle={openPuzzle} />
            </div>

            {/* re-keyed on each wrong guess so the shake replays */}
            <div
              key={shakeKey}
              style={{ flex: 'none', animation: feedback ? 'er-shake 0.4s' : undefined, animationPlayState: playState }}
            >
            <div style={styles.feedback}>{feedback ?? ''}</div>
            <div style={styles.keypad}>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((d) => (
                <button key={d} style={styles.key} onClick={() => guess(d)} disabled={locked || coolingDown}>
                  {d}
                </button>
              ))}
            </div>
            </div>
          </div>
        ) : (
          <div style={styles.cards}>
            {puzzles.map((p, i) => {
              const t = puzzleText(content, p);
              const st = status[i];
              return (
                <button
                  key={i}
                  className={st.solved ? 'secondary' : undefined}
                  style={{ ...styles.card, opacity: st.solved ? 0.75 : 1 }}
                  onClick={() => openCard(i)}
                  disabled={locked && !st.solved}
                >
                  <span style={{ fontSize: 34, lineHeight: 1 }}>{t.icon}</span>
                  <span style={{ fontSize: 17 }}>{t.title}</span>
                  <span style={{ fontSize: 16, fontWeight: 700 }}>
                    {st.solved ? `✓ Digit ${i + 1} = ${p.answer}` : `Digit ${i + 1}`}
                  </span>
                  {(st.hint || st.wrong > 0) && (
                    <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--muted)' }}>
                      {st.hint ? '💡 ' : ''}
                      {st.wrong > 0 ? `✗${st.wrong}` : ''}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Done overlay */}
      {finished && (
        <div style={styles.doneWrap}>
          {lockOpen &&
            CONFETTI.map((c, i) => (
              <span
                key={i}
                style={
                  {
                    ...styles.confetti,
                    '--dx': `${c.dx}px`,
                    '--dy': `${c.dy}px`,
                    animationDelay: `${c.delay}s`,
                  } as CSSProperties
                }
              >
                {c.emoji}
              </span>
            ))}
          <div className="card" style={styles.doneCard}>
            <div style={{ fontSize: 30, fontWeight: 900 }}>{lockOpen ? content.openText : content.timeUpText}</div>
            <div style={{ fontSize: 30, fontWeight: 900, letterSpacing: 6, margin: '6px 0' }}>
              {puzzles.map((p, i) => (status[i].solved ? p.answer : '_')).join('')}
            </div>
            <div>{detailOf(status)}</div>
            <div style={{ fontWeight: 800 }}>⭐ {score}</div>
          </div>
        </div>
      )}
    </GameSurface>
  );
}

// Fixed confetti burst (decoration only, so no seeded rng needed).
const CONFETTI = Array.from({ length: 14 }, (_, i) => {
  const angle = (i / 14) * Math.PI * 2;
  const dist = 120 + (i % 3) * 40;
  return {
    emoji: ['🎉', '✨', '🔑', '⭐'][i % 4],
    dx: Math.round(Math.cos(angle) * dist),
    dy: Math.round(Math.sin(angle) * dist),
    delay: (i % 4) * 0.08,
  };
});

const styles: Record<string, CSSProperties> = {
  column: { position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column' },
  hud: { padding: '10px 12px 6px', flex: 'none' },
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
  lockWrap: { flex: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '4px 0 6px' },
  shackle: {
    width: 90,
    height: 30,
    border: '8px solid var(--ink)',
    borderBottom: 'none',
    borderRadius: '45px 45px 0 0',
    marginBottom: -2,
    transformOrigin: '85% 100%',
    transition: 'transform 0.5s ease-out',
  },
  lockBody: {
    display: 'flex',
    gap: 6,
    padding: 8,
    background: 'var(--road)',
    border: '3px solid var(--ink)',
    borderRadius: 14,
    boxShadow: '0 4px 0 var(--ink)',
  },
  slot: {
    position: 'relative',
    width: 44,
    height: 50,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 28,
    fontWeight: 900,
    border: '3px solid var(--ink)',
    borderRadius: 8,
  },
  slotTick: {
    position: 'absolute',
    top: -9,
    right: -9,
    width: 20,
    height: 20,
    lineHeight: '16px',
    fontSize: 14,
    textAlign: 'center',
    background: 'var(--card)',
    color: 'var(--good)',
    border: '2px solid var(--ink)',
    borderRadius: '50%',
  },
  lockLabel: { fontSize: 16, fontWeight: 800, marginTop: 4 },
  cards: {
    flex: 1,
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gridAutoRows: 'minmax(0, 1fr)',
    gap: 10,
    padding: '6px 12px 14px',
    minHeight: 0,
    maxHeight: 420,
  },
  card: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    padding: 8,
    background: 'var(--card)',
    minHeight: 0,
  },
  panel: {
    flex: 1,
    minHeight: 0,
    display: 'flex',
    flexDirection: 'column',
    margin: '0 8px 8px',
    padding: 8,
    background: 'var(--card)',
    border: '3px solid var(--ink)',
    borderRadius: 'var(--radius)',
    boxShadow: '0 4px 0 var(--ink)',
  },
  panelHeader: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flex: 'none' },
  smallBtn: { padding: '6px 10px', fontSize: 16 },
  panelTitle: { fontSize: 20, fontWeight: 900, whiteSpace: 'nowrap' },
  scroll: {
    flex: 1,
    minHeight: 0,
    overflowY: 'auto',
    touchAction: 'pan-y',
    WebkitOverflowScrolling: 'touch',
    padding: '8px 2px',
  },
  question: { fontSize: 18, fontWeight: 800, textAlign: 'center', marginBottom: 8 },
  hintBox: {
    fontSize: 16,
    background: '#fff3a8',
    border: '2px dashed var(--ink)',
    borderRadius: 10,
    padding: '6px 10px',
    marginBottom: 8,
  },
  feedback: { flex: 'none', height: 24, textAlign: 'center', fontWeight: 900, color: 'var(--bad)', fontSize: 18 },
  keypad: { flex: 'none', display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 6 },
  key: { padding: 0, minWidth: 0, height: 54, fontSize: 26, background: 'var(--sky)' },
  doneWrap: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'rgba(43, 33, 24, 0.35)',
    zIndex: 3,
  },
  doneCard: { textAlign: 'center', fontSize: 20, position: 'relative' },
  confetti: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    fontSize: 32,
    animation: 'er-fly 1.2s ease-out forwards',
    pointerEvents: 'none',
  },
};
