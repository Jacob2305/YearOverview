import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { RoundProps } from '../types';
import type { NewFacesContent } from './content';
import { GameSurface } from '../../ui/GameSurface';
import { makeRng } from '../../ui/rng';
import { useAnimationFrame, useFinishOnce, useProgress, useTimeUp } from '../../ui/hooks';

interface Question {
  who: number; // index into content.newcomers
  choices: string[]; // names, includes the right one
  face: string; // placeholder emoji if there is no photo
}

export function Game({ content, seed, durationMs, timeLeftMs, paused, onProgress, onFinish }: RoundProps<NewFacesContent>) {
  const list = content.newcomers;
  const count = Math.max(1, list.length);
  const maxClue = 2; // facts are shown 0..2 (three clues)
  const bestPoints = content.pointsByClue[0] ?? 3;

  // ---- seeded question order + choices (same for every team) ----
  const questions = useMemo<Question[]>(() => {
    const rng = makeRng(seed + ':new-faces');
    const faces = rng.shuffle(content.placeholderFaces);
    return rng.shuffle(list.map((_, i) => i)).map((who, k) => {
      const right = list[who].name;
      const pool = [...new Set([...list.map((n) => n.name), ...content.decoyNames])].filter((n) => n !== right);
      const wrong = rng.shuffle(pool).slice(0, Math.max(0, content.choicesPerQuestion - 1));
      return { who, choices: rng.shuffle([right, ...wrong]), face: faces[k % Math.max(1, faces.length)] ?? '🙂' };
    });
  }, [seed, list, content.decoyNames, content.choicesPerQuestion, content.placeholderFaces]);

  // ---- game state ----
  const [qIdx, setQIdx] = useState(0);
  const [clue, setClue] = useState(0); // highest fact shown
  const [picked, setPicked] = useState<string | null>(null); // null = still asking
  const [gained, setGained] = useState(0); // points from this question
  const [points, setPoints] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [finished, setFinished] = useState(false);
  const clock = useRef(0); // game-time seconds in the current clue / welcome phase
  const [, setTick] = useState(0);

  const { finish } = useFinishOnce(onFinish);
  const reportProgress = useProgress(onProgress);

  const q = questions[qIdx];
  const who = q ? list[q.who] : undefined;
  const answered = picked !== null;
  const score = (p = points) => Math.round((100 * Math.min(p, bestPoints * count)) / (bestPoints * count));
  const detail = (c = correct, p = points) => `${c} of ${list.length} correct, ${p} pts`;

  useEffect(() => {
    reportProgress((100 * (qIdx + (answered ? 1 : 0))) / count);
  }, [qIdx, answered, count]); // eslint-disable-line react-hooks/exhaustive-deps

  useTimeUp(timeLeftMs, () => {
    setFinished(true);
    finish({ score: score(), detail: detail() });
  });

  // Answer (or time-out with name '' after the last clue runs out).
  const answer = (name: string) => {
    if (!q || !who || answered || paused || finished) return;
    const ok = name === who.name;
    const g = ok ? (content.pointsByClue[clue] ?? 1) : 0;
    setPicked(name);
    setGained(g);
    setPoints((p) => p + g);
    if (ok) setCorrect((c) => c + 1);
    clock.current = 0;
  };

  const nextClue = () => {
    if (answered || paused || finished || clue >= maxClue) return;
    setClue((c) => c + 1);
    clock.current = 0;
  };

  const advance = () => {
    if (qIdx >= questions.length - 1) {
      // Last one: finish early and show Done.
      setFinished(true);
      finish({ score: score(), detail: detail() });
      return;
    }
    setQIdx((i) => i + 1);
    setClue(0);
    setPicked(null);
    setGained(0);
    clock.current = 0;
  };

  // ---- game-time loop: auto clues, then the welcome card ----
  useAnimationFrame(!paused && !finished, (dt) => {
    clock.current += dt;
    if (!answered) {
      if (clock.current >= content.clueEverySec) {
        if (clue < maxClue) {
          setClue((c) => c + 1);
          clock.current = 0;
        } else answer(''); // ran out of clues: 0 points, reveal
      }
    } else if (clock.current >= content.welcomeSec) {
      advance();
    }
    setTick((n) => (n + 1) % 1000000);
  });

  // ---- drawing ----
  const timeFrac = durationMs > 0 ? Math.max(0, Math.min(1, timeLeftMs / durationMs)) : 0;
  const clueFrac = answered ? 0 : Math.max(0, 1 - clock.current / Math.max(0.1, content.clueEverySec));
  const photoOf = (name: string) => list.find((n) => n.name === name)?.photo ?? '';
  const facesByName = (name: string) => {
    const qq = questions.find((x) => list[x.who].name === name);
    return qq?.face ?? '🙂';
  };

  return (
    <GameSurface style={{ background: 'linear-gradient(var(--bg), #d9f2ef)', fontFamily: 'var(--font)', color: 'var(--ink)' }}>
      {/* HUD */}
      <div style={styles.hud}>
        <div style={styles.hudRow}>
          <span style={styles.chip}>⭐ Score {score()}</span>
          <span style={styles.chip}>
            👤 {Math.min(qIdx + 1, questions.length)} / {questions.length}
          </span>
        </div>
        <div style={styles.timerTrack} aria-label="time left">
          <div style={{ ...styles.timerFill, transform: `scaleX(${timeFrac})` }} />
        </div>
      </div>

      {q && who && (
        <div style={styles.body}>
          {/* Clue area, or the welcome card after answering */}
          {!answered ? (
            <div className="card" style={styles.clueCard}>
              <div style={styles.clueHead}>
                <span>🕵️ {content.whoText}</span>
                <span style={styles.pointsTag}>
                  +{content.pointsByClue[clue] ?? 1} pts
                </span>
              </div>
              {who.facts.slice(0, clue + 1).map((f, i) => (
                <div key={i} style={{ ...styles.fact, opacity: i === clue ? 1 : 0.7 }}>
                  <b>
                    {content.clueText} {i + 1}:
                  </b>{' '}
                  {f}
                </div>
              ))}
              <div style={styles.clueFoot}>
                <div style={styles.clueTrack}>
                  <div style={{ ...styles.clueFill, transform: `scaleX(${clueFrac})` }} />
                </div>
                {clue < maxClue && (
                  <button className="secondary" onClick={nextClue} disabled={paused} style={{ fontSize: 16, padding: '6px 12px' }}>
                    {content.nextClueText}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="card" style={styles.welcomeCard}>
              <Avatar photo={who.photo} face={q.face} size={96} />
              <div style={{ fontSize: 22, fontWeight: 900 }}>{content.welcomeText.replace('{name}', who.name)}</div>
              <div style={{ fontSize: 18, fontWeight: 800, color: gained > 0 ? 'var(--good)' : 'var(--bad)' }}>
                {gained > 0 ? `✓ ${content.correctText.replace('{points}', String(gained))}` : `✗ ${content.wrongText}`}
              </div>
            </div>
          )}

          {/* Name buttons */}
          <div style={styles.choices}>
            {q.choices.map((name) => {
              const isRight = name === who.name;
              const isPicked = name === picked;
              let mark = '';
              if (answered && isRight) mark = '✓';
              else if (answered && isPicked) mark = '✗';
              return (
                <button
                  key={name}
                  className={answered && !isRight ? 'secondary' : undefined}
                  onClick={() => answer(name)}
                  disabled={paused || finished}
                  style={{
                    ...styles.choice,
                    background: answered ? (isRight ? 'var(--good)' : isPicked ? 'var(--bad)' : 'var(--card)') : 'var(--card)',
                    color: answered && (isRight || isPicked) ? '#fff' : 'var(--ink)',
                  }}
                >
                  {photoOf(name) && <Avatar photo={photoOf(name)} face={facesByName(name)} size={40} />}
                  <span style={styles.choiceName}>{name}</span>
                  {mark && <span style={{ fontSize: 24 }}>{mark}</span>}
                </button>
              );
            })}
          </div>
        </div>
      )}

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

// Round photo, or an emoji face if missing / broken.
function Avatar({ photo, face, size }: { photo: string; face: string; size: number }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [photo]);
  const box: CSSProperties = {
    width: size,
    height: size,
    borderRadius: '50%',
    border: '3px solid var(--ink)',
    background: '#fff7ec',
    flexShrink: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    fontSize: size * 0.6,
    lineHeight: 1,
  };
  if (!photo || failed) return <span style={box}>{face}</span>;
  return <img src={photo} alt="" draggable={false} onError={() => setFailed(true)} style={{ ...box, objectFit: 'cover' }} />;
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
  },
  timerTrack: { height: 14, border: '3px solid var(--ink)', borderRadius: 999, background: 'var(--card)', overflow: 'hidden' },
  timerFill: { height: '100%', background: 'var(--sun)', transformOrigin: 'left center', transition: 'transform 0.25s linear' },
  body: {
    position: 'absolute',
    inset: 0,
    padding: '80px 12px 12px',
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    overflowY: 'auto',
  },
  clueCard: { display: 'flex', flexDirection: 'column', gap: 8, padding: 14, flexShrink: 0 },
  clueHead: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 900, fontSize: 20 },
  pointsTag: { background: 'var(--sun)', border: '2px solid var(--ink)', borderRadius: 999, padding: '2px 10px', fontSize: 16 },
  fact: { fontSize: 18, lineHeight: 1.3, background: '#fff7ec', borderRadius: 10, padding: '6px 10px', border: '2px solid var(--ink)' },
  clueFoot: { display: 'flex', alignItems: 'center', gap: 10, marginTop: 4 },
  clueTrack: { flex: 1, height: 10, border: '2px solid var(--ink)', borderRadius: 999, overflow: 'hidden', background: 'var(--card)' },
  clueFill: { height: '100%', background: 'var(--accent)', transformOrigin: 'left center' },
  welcomeCard: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, textAlign: 'center', padding: 16, flexShrink: 0 },
  choices: { display: 'grid', gap: 10 },
  choice: { display: 'flex', alignItems: 'center', gap: 10, width: '100%', minHeight: 56, textAlign: 'left', fontSize: 18 },
  choiceName: { flex: 1, overflow: 'hidden', textOverflow: 'ellipsis' },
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
