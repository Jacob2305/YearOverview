import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { RoundProps } from '../types';
import type { SeniorSendoffContent } from './content';
import { GameSurface } from '../../ui/GameSurface';
import { makeRng } from '../../ui/rng';
import { useAnimationFrame, useFinishOnce, useProgress, useTimeUp } from '../../ui/hooks';

type NameResult = 'solved' | 'skipped' | null;

/** Text that still starts with "TODO:" counts as not filled in, so we hide it. */
const isFilled = (s: string | undefined) => !!s && !s.trim().toUpperCase().startsWith('TODO');

export function Game({ content, seed, durationMs, timeLeftMs, paused, onProgress, onFinish }: RoundProps<SeniorSendoffContent>) {
  const seniors = content.seniors;
  const names = seniors.map((s) => s.name.toUpperCase());
  const initials = names.map((n) => n[0] ?? '?');
  const accepted = useMemo(
    () => [...new Set(content.acceptedWords.map((w) => w.toUpperCase()))],
    [content.acceptedWords],
  );

  // Scrambled letter tiles for every name, made once from the seed so all teams match.
  // Re-shuffles a few times so the tiles don't accidentally spell the name already.
  const scrambles = useMemo(() => {
    const rng = makeRng(seed + ':senior-sendoff');
    return names.map((name) => {
      const letters = name.split('');
      let out = rng.shuffle(letters);
      for (let i = 0; i < 6 && out.join('') === name && letters.length > 1; i++) out = rng.shuffle(letters);
      return out;
    });
  }, [seed, content.seniors]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- game state ----
  const [phase, setPhase] = useState<'names' | 'words'>('names');
  const [idx, setIdx] = useState(0); // which senior we're on
  const [placed, setPlaced] = useState<number[]>([]); // tile indices, in tap order
  const [results, setResults] = useState<NameResult[]>(() => seniors.map(() => null));
  const [celebrateUntil, setCelebrateUntil] = useState<number | null>(null); // game time
  const [built, setBuilt] = useState<number[]>([]); // part 2: initial-tile indices
  const [found, setFound] = useState<string[]>([]);
  const [msg, setMsg] = useState<{ text: string; good: boolean } | null>(null);
  const [shakeKey, setShakeKey] = useState(0); // bump to replay the ✗ shake
  const [finished, setFinished] = useState(false);
  const time = useRef(0); // game time in seconds; stops while paused

  const { finish } = useFinishOnce(onFinish);
  const reportProgress = useProgress(onProgress);

  // ---- scoring ----
  const solvedCount = results.filter((r) => r === 'solved').length;
  const skippedCount = results.filter((r) => r === 'skipped').length;
  const calcScore = (res: NameResult[], words: string[]) => {
    const part1 =
      res.filter((r) => r === 'solved').length * content.pointsPerName +
      res.filter((r) => r === 'skipped').length * content.pointsPerSkippedName;
    const main = Math.min(words.length, content.wordsNeeded) * content.pointsPerWord;
    const bonus = Math.max(0, words.length - content.wordsNeeded) * content.bonusWordPoints;
    return Math.max(0, Math.min(100, Math.round(part1 + main + bonus)));
  };
  const score = calcScore(results, found);
  const detailText = (res: NameResult[], words: string[]) =>
    `${res.filter((r) => r === 'solved').length} names spelled, ${words.length} words`;
  useEffect(() => reportProgress(score), [score]); // eslint-disable-line react-hooks/exhaustive-deps

  useTimeUp(timeLeftMs, () => {
    setFinished(true);
    finish({ score, detail: detailText(results, found) });
  });

  // Game clock: only used to end the 🎓 celebration (so pausing freezes it).
  const goNext = () => {
    setCelebrateUntil(null);
    setPlaced([]);
    setMsg(null);
    if (idx + 1 >= seniors.length) setPhase('words');
    else setIdx(idx + 1);
  };
  useAnimationFrame(!paused && !finished, (dt) => {
    time.current += dt;
    if (celebrateUntil !== null && time.current >= celebrateUntil) goNext();
  });

  const locked = paused || finished;
  const celebrating = celebrateUntil !== null;

  // ---- part 1 actions ----
  const name = names[idx] ?? '';
  const tiles = scrambles[idx] ?? [];

  const resolveName = (how: 'solved' | 'skipped') => {
    const next = [...results];
    next[idx] = how;
    setResults(next);
    setCelebrateUntil(time.current + content.celebrateSec);
    setMsg(how === 'solved' ? { text: content.correctText, good: true } : null);
  };

  const tapTile = (t: number) => {
    if (locked || celebrating || placed.includes(t)) return;
    const next = [...placed, t];
    setPlaced(next);
    setMsg(null);
    if (next.length < tiles.length) return;
    // All letters placed: compare the spelled text (duplicate letters are interchangeable).
    if (next.map((i) => tiles[i]).join('') === name) {
      resolveName('solved');
    } else {
      setPlaced([]);
      setShakeKey((k) => k + 1);
      setMsg({ text: content.wrongText, good: false });
    }
  };
  const unplace = (pos: number) => {
    if (locked || celebrating) return;
    setPlaced(placed.filter((_, i) => i !== pos));
  };
  const skipName = () => {
    if (locked || celebrating) return;
    // Show the name in the right order: match each letter to an unused tile.
    const used = new Set<number>();
    const order = name.split('').map((ch) => {
      const t = tiles.findIndex((c, i) => c === ch && !used.has(i));
      used.add(t);
      return t;
    });
    setPlaced(order);
    resolveName('skipped');
  };
  const jumpToWords = () => {
    if (locked) return;
    setResults(results.map((r) => r ?? 'skipped'));
    setCelebrateUntil(null);
    setPlaced([]);
    setMsg(null);
    setPhase('words');
  };

  // ---- part 2 actions ----
  const builtWord = built.map((i) => initials[i]).join('');
  const tapInitial = (i: number) => {
    if (locked || built.includes(i)) return;
    setBuilt([...built, i]);
    setMsg(null);
  };
  const unbuild = (pos: number) => {
    if (locked) return;
    setBuilt(built.filter((_, i) => i !== pos));
  };
  const submitWord = () => {
    if (locked || built.length === 0) return;
    const w = builtWord;
    setBuilt([]);
    if (found.includes(w)) {
      setShakeKey((k) => k + 1);
      setMsg({ text: `✗ ${content.duplicateText}`, good: false });
      return;
    }
    if (!accepted.includes(w)) {
      setShakeKey((k) => k + 1);
      setMsg({ text: `✗ ${content.invalidText}`, good: false });
      return;
    }
    const next = [...found, w];
    setFound(next);
    const bonus = next.length > content.wordsNeeded;
    setMsg({ text: `✓ ${w}${bonus ? ' — bonus!' : '!'}`, good: true });
    if (next.length >= accepted.length) {
      // Found every word: finish early.
      setFinished(true);
      finish({ score: calcScore(results, next), detail: detailText(results, next) });
    }
  };

  // ---- drawing ----
  const timeFrac = durationMs > 0 ? Math.max(0, Math.min(1, timeLeftMs / durationMs)) : 0;
  const playState = paused ? 'paused' : 'running';
  const senior = seniors[idx];
  const showNudge = phase === 'names' && timeLeftMs <= content.nudgeAtSecondsLeft * 1000 && !finished;

  return (
    <GameSurface style={{ background: 'linear-gradient(var(--bg), #ffe1b8)', fontFamily: 'var(--font)', color: 'var(--ink)' }}>
      <style>{KEYFRAMES}</style>

      {/* Top bar: score, progress, timer */}
      <div style={styles.hud}>
        <div style={styles.hudRow}>
          <span style={styles.chip}>⭐ Score {score}</span>
          <span style={styles.chip}>
            {phase === 'names' ? `🎓 ${Math.min(idx + 1, seniors.length)} / ${seniors.length}` : `📝 ${found.length} / ${content.wordsNeeded}`}
          </span>
        </div>
        <div style={styles.timerTrack} aria-label="time left">
          <div style={{ ...styles.timerFill, transform: `scaleX(${timeFrac})` }} />
        </div>
      </div>

      <div style={styles.body}>
        {phase === 'names' ? (
          <>
            <h2 style={styles.title}>{content.part1Title}</h2>

            {/* Photo or placeholder card */}
            <SeniorCard key={idx} photo={senior?.photo ?? ''} celebrating={celebrating} index={idx} />
            {isFilled(senior?.clue) && <div style={styles.clue}>{senior?.clue}</div>}

            {/* Answer slots */}
            <div
              key={`slots-${shakeKey}`}
              style={{ ...styles.tileRow, animation: shakeKey ? 'ss-shake 0.4s' : undefined, animationPlayState: playState }}
              aria-label="your spelling"
            >
              {tiles.map((_, pos) => {
                const t = placed[pos];
                const filled = t !== undefined;
                const isInitial = celebrating && pos === 0;
                return (
                  <button
                    key={pos}
                    onClick={() => filled && unplace(pos)}
                    style={{
                      ...styles.tile,
                      ...(filled ? styles.tilePlaced : styles.slotEmpty),
                      ...(celebrating ? styles.tileDone : null),
                      ...(isInitial ? styles.tileInitial : null),
                    }}
                    aria-label={filled ? `remove ${tiles[t]}` : 'empty slot'}
                  >
                    {filled ? tiles[t] : ''}
                    {isInitial && <span style={styles.star}>★</span>}
                  </button>
                );
              })}
            </div>

            {celebrating ? (
              <div style={{ ...styles.celebrate, animationPlayState: playState }}>
                🎓 <b>{seniors[idx]?.name}</b> 🎉
                <div style={styles.small}>
                  Initial: <b>{initials[idx]}</b>
                  {results[idx] === 'skipped' ? ` (skipped, +${content.pointsPerSkippedName})` : ` (+${content.pointsPerName})`}
                </div>
              </div>
            ) : (
              <>
                {/* Scrambled letter tiles */}
                <div style={styles.tileRow}>
                  {tiles.map((ch, t) => {
                    const used = placed.includes(t);
                    return (
                      <button
                        key={t}
                        onClick={() => tapTile(t)}
                        disabled={used}
                        style={{ ...styles.tile, ...(used ? styles.tileUsed : null) }}
                        aria-label={`letter ${ch}`}
                      >
                        {used ? '' : ch}
                      </button>
                    );
                  })}
                </div>
                <div style={styles.hint}>{content.part1Hint}</div>
                <button className="secondary" style={styles.wideBtn} onClick={skipName}>
                  ⏭ {content.skipText}
                </button>
              </>
            )}

            {showNudge && (
              <div style={styles.nudge}>
                ⏰ {content.nudgeText}
                <button style={{ marginTop: 6 }} onClick={jumpToWords}>
                  {content.nudgeButton}
                </button>
              </div>
            )}
          </>
        ) : (
          <>
            <h2 style={styles.title}>{content.part2Title}</h2>
            <div style={styles.hint}>{content.part2Hint}</div>

            {/* Word being built */}
            <div
              key={`built-${shakeKey}`}
              style={{ ...styles.tileRow, animation: shakeKey ? 'ss-shake 0.4s' : undefined, animationPlayState: playState }}
              aria-label="your word"
            >
              {initials.map((_, pos) => {
                const i = built[pos];
                const filled = i !== undefined;
                return (
                  <button
                    key={pos}
                    onClick={() => filled && unbuild(pos)}
                    style={{ ...styles.tile, ...(filled ? styles.tilePlaced : styles.slotEmpty) }}
                    aria-label={filled ? `remove ${initials[i]}` : 'empty slot'}
                  >
                    {filled ? initials[i] : ''}
                  </button>
                );
              })}
            </div>

            {/* The initials */}
            <div style={styles.tileRow}>
              {initials.map((ch, i) => {
                const used = built.includes(i);
                return (
                  <button
                    key={i}
                    onClick={() => tapInitial(i)}
                    disabled={used}
                    style={{ ...styles.tile, ...styles.tileBig, ...(used ? styles.tileUsed : null) }}
                    aria-label={`letter ${ch}`}
                  >
                    {used ? '' : ch}
                  </button>
                );
              })}
            </div>

            <div style={styles.btnRow}>
              <button className="secondary" onClick={() => !locked && setBuilt([])} disabled={built.length === 0}>
                {content.clearText}
              </button>
              <button onClick={submitWord} disabled={built.length === 0} style={{ flex: 1 }}>
                ✓ {content.submitText}
              </button>
            </div>

            <div style={styles.foundLine}>
              Found {Math.min(found.length, content.wordsNeeded)} of {content.wordsNeeded}
              {found.length > content.wordsNeeded ? ` (+${found.length - content.wordsNeeded} bonus!)` : ' (+bonus)'}
            </div>
            <div style={styles.chips}>
              {found.map((w, i) => (
                <span key={w} style={{ ...styles.wordChip, ...(i >= content.wordsNeeded ? styles.bonusChip : null) }}>
                  {i >= content.wordsNeeded ? '⭐' : '✓'} {w}
                </span>
              ))}
            </div>
          </>
        )}

        {/* Feedback message (never color alone: ✓ / ✗ text) */}
        {msg && (
          <div style={{ ...styles.msg, background: msg.good ? 'var(--card)' : 'var(--ink)', color: msg.good ? 'var(--ink)' : 'var(--card)' }}>
            {msg.text}
          </div>
        )}
      </div>

      {finished && (
        <div style={styles.doneWrap}>
          <div className="card" style={styles.doneCard}>
            <div style={{ fontSize: 32, fontWeight: 900 }}>{content.doneText} 🎓</div>
            <div>
              {solvedCount} spelled, {skippedCount} skipped
            </div>
            <div>{found.length} words found</div>
          </div>
        </div>
      )}
    </GameSurface>
  );
}

/** Photo of the senior, or a 🎓 placeholder card if there is no photo / it fails to load. */
function SeniorCard({ photo, celebrating, index }: { photo: string; celebrating: boolean; index: number }) {
  const [broken, setBroken] = useState(false);
  const showPhoto = photo && !broken;
  return (
    <div style={{ ...styles.photoCard, transform: celebrating ? 'scale(1.06) rotate(-2deg)' : undefined }}>
      {showPhoto ? (
        <img src={photo} alt={`Senior ${index + 1}`} onError={() => setBroken(true)} style={styles.photo} />
      ) : (
        <div style={styles.placeholder}>
          <span style={{ fontSize: 52, lineHeight: 1 }}>{celebrating ? '🥳' : '🎓'}</span>
          <span style={{ fontSize: 16, fontWeight: 800 }}>Senior #{index + 1}</span>
        </div>
      )}
    </div>
  );
}

const KEYFRAMES = `
@keyframes ss-shake {
  0%, 100% { transform: translateX(0); }
  20% { transform: translateX(-10px); }
  40% { transform: translateX(10px); }
  60% { transform: translateX(-6px); }
  80% { transform: translateX(6px); }
}
@keyframes ss-pop {
  0% { transform: scale(0.6); opacity: 0; }
  60% { transform: scale(1.12); opacity: 1; }
  100% { transform: scale(1); }
}`;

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
  },
  timerTrack: { height: 14, border: '3px solid var(--ink)', borderRadius: 999, background: 'var(--card)', overflow: 'hidden' },
  timerFill: { height: '100%', background: 'var(--sun)', transformOrigin: 'left center', transition: 'transform 0.25s linear' },
  body: {
    position: 'absolute',
    inset: 0,
    top: 76,
    padding: '4px 12px 16px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 12,
    overflowY: 'auto',
  },
  title: { fontSize: 24, fontWeight: 900, textAlign: 'center', margin: 0 },
  hint: { fontSize: 16, textAlign: 'center', color: 'var(--muted)', maxWidth: 340 },
  clue: { fontSize: 18, fontWeight: 700, textAlign: 'center', maxWidth: 340 },
  photoCard: {
    width: 120,
    height: 120,
    flexShrink: 0,
    borderRadius: 'var(--radius)',
    border: '3px solid var(--ink)',
    boxShadow: '0 5px 0 var(--ink)',
    background: 'var(--card)',
    overflow: 'hidden',
    transition: 'transform 0.3s',
  },
  photo: { width: '100%', height: '100%', objectFit: 'cover', display: 'block' },
  placeholder: {
    width: '100%',
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    background: 'repeating-linear-gradient(45deg, #fff, #fff 10px, #fff4e0 10px, #fff4e0 20px)',
  },
  tileRow: { display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 6, maxWidth: 360 },
  tile: {
    position: 'relative',
    width: 50,
    height: 56,
    padding: 0,
    fontSize: 28,
    fontWeight: 900,
    borderRadius: 12,
    background: 'var(--card)',
    touchAction: 'manipulation',
  },
  tileBig: { width: 64, height: 68, fontSize: 34, background: 'var(--sun)' },
  tilePlaced: { background: 'var(--sky)', color: 'var(--card)' },
  slotEmpty: { background: 'rgba(255,255,255,0.5)', borderStyle: 'dashed', boxShadow: 'none' },
  tileUsed: { opacity: 0.25, boxShadow: 'none' },
  tileDone: { background: 'var(--good)', color: 'var(--card)' },
  tileInitial: {
    background: 'var(--sun)',
    color: 'var(--ink)',
    textDecoration: 'underline',
    animation: 'ss-pop 0.5s',
  },
  star: { position: 'absolute', top: -14, right: -8, fontSize: 18 },
  celebrate: { fontSize: 26, textAlign: 'center', animation: 'ss-pop 0.5s' },
  small: { fontSize: 16, fontWeight: 700, marginTop: 4 },
  wideBtn: { width: '100%', maxWidth: 340 },
  btnRow: { display: 'flex', gap: 10, width: '100%', maxWidth: 340 },
  nudge: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    fontWeight: 800,
    fontSize: 16,
    padding: 10,
    border: '3px dashed var(--ink)',
    borderRadius: 'var(--radius)',
    background: 'var(--card)',
  },
  foundLine: { fontSize: 18, fontWeight: 800 },
  chips: { display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center', maxWidth: 340 },
  wordChip: {
    background: 'var(--card)',
    border: '3px solid var(--ink)',
    borderRadius: 999,
    padding: '4px 12px',
    fontSize: 18,
    fontWeight: 900,
    animation: 'ss-pop 0.4s',
  },
  bonusChip: { background: 'var(--sun)' },
  msg: {
    padding: '6px 14px',
    borderRadius: 999,
    border: '3px solid var(--ink)',
    fontSize: 18,
    fontWeight: 900,
    textAlign: 'center',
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
