// /dev/round/:id — play one round alone. No Firebase, no teams, no room.
// If the round has its own test page (`Lab`), that is shown instead;
// add ?generic=1 for this generic harness.
import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { roundRegistry } from '../../rounds/registry';
import { getPlan, roundPlayMs } from '../../core/plan';
import { gameConfig } from '../../config/game.config';
import type { RoundResult } from '../../rounds/types';
import { RoundLoader } from '../shared';

const TICK_MS = 100;

export function DevRound() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const def = roundRegistry[id];
  if (def?.Lab && params.get('generic') !== '1') {
    const Lab = def.Lab;
    return (
      <>
        <RoundLoader><Lab /></RoundLoader>
        <Link to={`/dev/round/${id}?generic=1`} style={{ position: 'fixed', left: 4, bottom: 4, zIndex: 1000, fontSize: 12, background: 'var(--card)', padding: '2px 6px', borderRadius: 6, opacity: 0.8 }}>
          generic harness
        </Link>
      </>
    );
  }
  return <GenericHarness id={id} />;
}

function GenericHarness({ id }: { id: string }) {
  const def = roundRegistry[id];
  const planned = getPlan().find((r) => r.slot.id === id);
  const defaultMs = planned ? roundPlayMs(planned, [1]) : gameConfig.defaults.playMs; // a team of one

  const [seed, setSeed] = useState('dev-seed');
  const [durationMs, setDurationMs] = useState(defaultMs);
  const [timeLeftMs, setTimeLeftMs] = useState(defaultMs);
  const [paused, setPaused] = useState(false);
  const [runKey, setRunKey] = useState(0); // bump to remount the game
  const [result, setResult] = useState<RoundResult | null>(null);
  const [progress, setProgress] = useState<number[]>([]);
  const [lateWarning, setLateWarning] = useState(false);
  const [narrow, setNarrow] = useState(window.innerWidth < 700);

  useEffect(() => {
    const onResize = () => setNarrow(window.innerWidth < 700);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Local countdown. Stops when paused or once the round has finished.
  const running = !paused && !result && timeLeftMs > 0;
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setTimeLeftMs((ms) => Math.max(0, ms - TICK_MS)), TICK_MS);
    return () => clearInterval(t);
  }, [running]);

  // Warn if the round ignores time-up (it should report its partial score).
  const resultRef = useRef(result);
  resultRef.current = result;
  useEffect(() => {
    if (timeLeftMs > 0 || result) return;
    const t = setTimeout(() => { if (!resultRef.current) setLateWarning(true); }, 1500);
    return () => clearTimeout(t);
  }, [timeLeftMs, result]);

  function restart(newDuration = durationMs) {
    setTimeLeftMs(newDuration);
    setResult(null);
    setProgress([]);
    setLateWarning(false);
    setPaused(false);
    setRunKey((k) => k + 1);
  }

  if (!def) {
    return (
      <div className="page">
        <Link to="/dev">← Dev</Link>
        <h1>No round "{id}"</h1>
        <p>It is not listed in rounds/registry.ts.</p>
      </div>
    );
  }

  const { Game, TeammateView, ResultView } = def;
  const sec = (ms: number) => Math.ceil(ms / 1000);

  const game = (
    <RoundLoader>
      <Game
        key={`${runKey}-${seed}`}
        content={def.content}
        seed={seed}
        durationMs={durationMs}
        timeLeftMs={timeLeftMs}
        paused={paused}
        untimed={planned?.untimed}
        onProgress={(p) => setProgress((list) => [...list.slice(-19), p])}
        onFinish={(r) => {
          console.log(`[${id}] onFinish`, r);
          setResult(r);
        }}
      />
    </RoundLoader>
  );

  const resultBox = result && (
    <div className="card" style={{ background: 'var(--sun)' }}>
      <strong style={{ fontSize: 28 }}>Score: {result.score} / 100</strong>
      {result.detail && <div>{result.detail}</div>}
      {(result.score < 0 || result.score > 100 || !Number.isFinite(result.score)) && (
        <div style={{ color: 'var(--bad)' }}>⚠️ Score must be a number from 0 to 100.</div>
      )}
    </div>
  );

  // On a phone: game fills the screen under a slim toolbar.
  if (narrow) {
    return (
      <div style={{ position: 'fixed', inset: 0, display: 'flex', flexDirection: 'column' }}>
        <div className="row" style={{ padding: 6, gap: 6, background: 'var(--card)', borderBottom: '3px solid var(--ink)' }}>
          <Link to="/dev"><button className="secondary">←</button></Link>
          <button className="secondary" onClick={() => restart()}>↻</button>
          <button className="secondary" onClick={() => setPaused((p) => !p)}>{paused ? '▶' : '⏸'}</button>
          <strong>{sec(timeLeftMs)}s</strong>
          {result && <strong>· {result.score}/100</strong>}
        </div>
        <div className="round-stage" style={{ flex: 1 }}>{game}</div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', gap: 24, padding: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
      {/* Phone-sized stage */}
      <div>
        <div
          className="round-stage"
          style={{ width: 375, height: 700, border: '6px solid var(--ink)', borderRadius: 32, background: 'var(--bg)' }}
        >
          {game}
        </div>
      </div>

      {/* Controls */}
      <div style={{ flex: 1, minWidth: 320, maxWidth: 480, display: 'grid', gap: 12 }}>
        <Link to="/dev">← All rounds</Link>
        {def.Lab && <Link to={`/dev/round/${id}`}>🧪 Open this round's own test page</Link>}
        <h1 style={{ margin: 0 }}>{def.title}</h1>
        <p className="muted" style={{ margin: 0 }}>{def.instructions}</p>

        <div className="card" style={{ display: 'grid', gap: 10 }}>
          <div className="row">
            <button onClick={() => restart()}>↻ Restart</button>
            <button className="secondary" onClick={() => setPaused((p) => !p)}>{paused ? '▶ Resume' : '⏸ Pause'}</button>
            <button className="secondary" onClick={() => setTimeLeftMs(0)}>⏹ Time up</button>
          </div>
          <label>
            Time left: <strong>{sec(timeLeftMs)}s</strong> of {sec(durationMs)}s
            <input
              type="range" min={0} max={durationMs} step={1000} value={timeLeftMs}
              onChange={(e) => setTimeLeftMs(Number(e.target.value))}
              style={{ width: '100%', padding: 0 }}
            />
          </label>
          <label className="row">
            Duration (s)
            <input
              type="number" min={10} max={600} value={sec(durationMs)} style={{ width: 100 }}
              onChange={(e) => {
                const ms = Math.max(10, Number(e.target.value)) * 1000;
                setDurationMs(ms);
                restart(ms);
              }}
            />
          </label>
          <label className="row">
            Seed
            <input value={seed} onChange={(e) => { setSeed(e.target.value); restart(); }} style={{ flex: 1 }} />
            <button className="secondary" onClick={() => { setSeed(Math.random().toString(36).slice(2, 8)); restart(); }}>🎲</button>
          </label>
        </div>

        {resultBox}
        {lateWarning && (
          <div className="card" style={{ color: 'var(--bad)' }}>
            ⚠️ Time ran out but the round did not call onFinish. It should report its partial score.
          </div>
        )}
        <div className="muted">Progress events: {progress.length ? progress.join(', ') : 'none yet'}</div>

        {TeammateView && (
          <div>
            <h3>Teammate view</h3>
            <div className="round-stage" style={{ width: 375, height: 500, border: '4px dashed var(--ink)', borderRadius: 24 }}>
              <TeammateView content={def.content} seed={seed} />
            </div>
          </div>
        )}
        {ResultView && (
          <div>
            <h3>Result view (host screen)</h3>
            <div className="card">
              <ResultView
                content={def.content}
                seed={seed}
                results={result ? [{ teamId: 't1', name: 'Dev team', color: '#e4572e', symbol: '🛠️', latest: result, best: result }] : []}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
