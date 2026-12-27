// Dev test page for Volunteer Day (/dev/round/volunteer-day): 0-5 bots with
// a skill slider, team size, time speed, fake lag, force any request, grow
// all trees, "trees cannot die", a live view of one plot's data and FPS.
// The practice runs first; bots tap "I'm ready" after a few seconds (or not),
// and you can skip the practice or open the garden at once.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { NetTeam, RoundNet, RoundResult } from '../types';
import { createFakeNet } from '../../ui/fakeNet';
import { content } from './content';
import { GardenGame, type LabHooks } from './Game';
import { OPEN_KEY, readyCount, splitTime } from './logic/opening';
import { watchOpening } from './opening';
import { Bot, runBots } from './bots';
import { createSpeedClock } from './logic/clock';
import { KINDS, type Kind } from './logic/types';
import type { GardenSync } from './sync';
import type { Engine } from './render/engine';

const BOT_NAMES = ['Ava', 'Ben', 'Cal', 'Dee', 'Eli'];
const UNTIMED_S = 1200; // the real round: no timer, a hidden 20 min cap
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** A RoundNet whose transactions take `lag` ms there and back (half each way). */
function withLag(net: RoundNet, lag: () => number): RoundNet {
  return Object.create(net, {
    updateShared: {
      value: async <T,>(key: string, fn: (cur: T | null) => T | undefined) => {
        const l = lag();
        if (l > 0) await sleep(l / 2);
        const r = await net.updateShared(key, fn);
        if (l > 0) await sleep(l / 2);
        return r;
      },
    },
  });
}

export function Lab() {
  const [botCount, setBotCount] = useState(3);
  const [skill, setSkill] = useState(0.6);
  const [players, setPlayers] = useState(0); // 0 = real team size
  const [lengthS, setLengthS] = useState(UNTIMED_S);
  const [botsReady, setBotsReady] = useState(true);
  const [openInfo, setOpenInfo] = useState('');
  const untimed = lengthS === UNTIMED_S;
  const [speed, setSpeed] = useState(1);
  const [lag, setLag] = useState(0);
  const [noDeath, setNoDeath] = useState(false);
  const [runKey, setRunKey] = useState(0);
  const [paused, setPaused] = useState(false);
  const [timeLeftMs, setTimeLeftMs] = useState(lengthS * 1000);
  const [result, setResult] = useState<RoundResult | null>(null);
  const [progress, setProgress] = useState('');
  const [plotIdx, setPlotIdx] = useState(12);
  const [kind, setKind] = useState<Kind>('fly');
  const [info, setInfo] = useState({ fps: 0, json: '' });

  const live = useRef({ skill, lag, noDeath });
  live.current = { skill, lag, noDeath };
  const mine = useRef<{ sync: GardenSync; engine: Engine; clock: () => number } | null>(null);
  const myOpening = useRef<{ markReady: () => void } | null>(null);

  // A fresh fake network, clock and bots for every run.
  const run = useMemo(() => {
    const team: NetTeam = {
      id: 't1', name: 'Seedlings', color: '#43a37b', symbol: '🌱',
      members: ['You', ...BOT_NAMES.slice(0, botCount)].map((n, i) => ({ id: `p${i}-${n}`, name: n, connected: true })),
    };
    const fake = createFakeNet({ teams: [team] });
    const clock = createSpeedClock();
    fake.setClock(clock.read);
    const durationMs = lengthS * 1000;
    const lagged = (id: string) => withLag(fake.netFor(id), () => live.current.lag);
    return { fake, team, clock, durationMs, net: lagged(team.members[0].id), lagged };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runKey, botCount, lengthS, players, botsReady]);

  useEffect(() => { run.fake.setLag(lag); }, [run, lag]);
  useEffect(() => { run.clock.setSpeed(speed); }, [run, speed]);
  useEffect(() => { run.clock.setPaused(paused); }, [run, paused]);

  // The round timer shown to the Game.
  useEffect(() => {
    setResult(null);
    setProgress('');
    const id = setInterval(() => setTimeLeftMs(Math.max(0, run.durationMs - run.clock.read())), 100);
    return () => clearInterval(id);
  }, [run]);

  // Bots.
  useEffect(() => {
    const { practiceMs, gardenMs } = splitTime(content, run.durationMs);
    const stops: (() => void)[] = [];
    const bots = run.team.members.slice(1).map((m, n) => {
      const net = run.lagged(m.id);
      // Each bot does its own "practice": ready after a few seconds (real time).
      const opening = watchOpening(net, practiceMs, content.startCountdownMs);
      stops.push(opening.start());
      if (botsReady) {
        const t = setTimeout(() => opening.markReady(), 2500 + n * 1500);
        stops.push(() => clearTimeout(t));
      }
      return new Bot(content, net, {
        seed: 'lab', gardenMs,
        players: () => players || run.team.members.length,
        clock: opening.gardenClock,
        noDeath: () => live.current.noDeath,
        skill: () => live.current.skill,
        teamBots: () => botCount,
      }, n);
    });
    const stop = runBots(bots, () => run.clock.paused || run.clock.read() >= run.durationMs);
    return () => { stop(); stops.forEach((f) => f()); bots.forEach((b) => b.dispose()); };
  }, [run, players, botCount, botsReady]);

  // Who is ready, and when the garden opens.
  useEffect(() => run.net.onShared(run.net.me.teamId, (shared) => {
    const { ready, total } = readyCount(run.team.members, shared);
    const open = shared[OPEN_KEY];
    setOpenInfo(`ready ${ready}/${total} · ${typeof open === 'number' ? `garden opens at ${(open / 1000).toFixed(1)} s` : 'not open yet'}`);
  }), [run]);

  // Live plot data + FPS.
  useEffect(() => {
    const id = setInterval(() => {
      const m = mine.current;
      if (!m) return;
      const now = m.clock();
      const g = m.sync.garden();
      const p = m.sync.plot(plotIdx);
      const v = g ? g.settle(p, plotIdx, now) : null;
      setInfo({ fps: m.engine.fps(), json: JSON.stringify({ now: Math.round(now), phase: g?.phaseAt(now), view: v, stored: p }, null, 1) });
    }, 250);
    return () => clearInterval(id);
  }, [plotIdx]);

  const hooks: LabHooks = useMemo(() => ({
    players: players || undefined,
    noDeath: () => live.current.noDeath,
    onReady: (x) => { mine.current = x; (window as unknown as { vdLab?: unknown }).vdLab = x; },
    onOpening: (x) => { myOpening.current = x; },
  }), [players]);

  const restart = () => { setPaused(false); setRunKey((k) => k + 1); };
  const allPlots = (fn: (s: GardenSync, i: number) => void) => { const s = mine.current?.sync; if (s) for (let i = 0; i < s.size; i++) fn(s, i); };

  return (
    // Its own scroll box: the game locks page scrolling while it runs.
    <div style={{ position: 'fixed', inset: 0, overflowY: 'auto', display: 'flex', flexWrap: 'wrap', gap: 16, padding: 12, alignItems: 'flex-start', alignContent: 'flex-start' }}>
      <div className="round-stage" style={{ width: 375, maxWidth: '100%', height: 553, border: '6px solid var(--ink)', borderRadius: 28, boxSizing: 'content-box' }}>
        <GardenGame
          key={runKey + '-' + botCount + '-' + lengthS + '-' + players + '-' + botsReady}
          content={content}
          seed="lab"
          durationMs={run.durationMs}
          untimed={untimed}
          timeLeftMs={timeLeftMs}
          paused={paused}
          net={run.net}
          lab={hooks}
          onProgress={(p, note) => setProgress(`${Math.round(p)}% · ${note ?? ''}`)}
          onFinish={(r) => setResult(r)}
        />
      </div>

      <div style={{ flex: 1, minWidth: 300, maxWidth: 480, display: 'grid', gap: 10 }}>
        <a href="/dev">← Dev</a>
        <h2 style={{ margin: 0 }}>Volunteer Day lab</h2>
        <div className="card" style={{ display: 'grid', gap: 8 }}>
          <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
            <button onClick={restart}>↻ Restart</button>
            <button className="secondary" onClick={() => setPaused((p) => !p)}>{paused ? '▶ Resume' : '⏸ Pause'}</button>
            <button className="secondary" onClick={() => run.clock.skip(10_000)}>⏩ +10 s</button>
            <button className="secondary" onClick={() => run.clock.skip(Math.max(0, run.durationMs - run.clock.read()))}>⏹ Time up</button>
          </div>
          <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
            <button className="secondary" onClick={() => myOpening.current?.markReady()}>✅ I'm ready (skip practice)</button>
            <button className="secondary" onClick={() => { run.net.setOnce(OPEN_KEY, Math.round(run.clock.read() + content.startCountdownMs)).catch(() => {}); }}>⏭ Open garden now</button>
          </div>
          <label><input type="checkbox" checked={botsReady} onChange={() => setBotsReady((v) => !v)} /> Bots tap I'm ready after a few seconds (restarts)</label>
          <div>{openInfo}</div>
          <div><strong>{Math.ceil(timeLeftMs / 1000)}s</strong> {untimed ? 'left of the hidden cap' : 'left'} · FPS <strong>{info.fps}</strong> · host sees: {progress || '–'}</div>
          {result && (
            <div style={{ background: 'var(--sun)', padding: 6, borderRadius: 8 }}>
              <strong>Score {result.score}</strong> · {result.detail}
              {result.awards?.map((a) => <div key={a} style={{ fontSize: 14 }}>{a}</div>)}
            </div>
          )}
        </div>

        <div className="card" style={{ display: 'grid', gap: 8 }}>
          <label>Bots on my team: <strong>{botCount}</strong>
            <input type="range" min={0} max={5} value={botCount} onChange={(e) => setBotCount(+e.target.value)} style={{ width: '100%' }} />
          </label>
          <label>Bot skill: <strong>{Math.round(skill * 100)}%</strong>
            <input type="range" min={0} max={1} step={0.05} value={skill} onChange={(e) => setSkill(+e.target.value)} style={{ width: '100%' }} />
          </label>
          <label>Team size for the rules (restarts):{' '}
            <select value={players} onChange={(e) => setPlayers(+e.target.value)}>
              <option value={0}>real ({botCount + 1})</option>
              {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          <label>Time speed: <strong>×{speed}</strong>
            <input type="range" min={0.25} max={4} step={0.25} value={speed} onChange={(e) => setSpeed(+e.target.value)} style={{ width: '100%' }} />
          </label>
          <label>Fake lag: <strong>{lag} ms</strong>
            <input type="range" min={0} max={600} step={25} value={lag} onChange={(e) => setLag(+e.target.value)} style={{ width: '100%' }} />
          </label>
          <label>Round length:{' '}
            <select value={lengthS} onChange={(e) => setLengthS(+e.target.value)}>
              <option value={UNTIMED_S}>no timer (real: practice, then 3 min; 20 min hidden cap)</option>
              <option value={200}>200 s timed</option>
              <option value={90}>90 s</option>
              <option value={30}>30 s (dev timer ×0.15)</option>
            </select>
          </label>
          <label><input type="checkbox" checked={noDeath} onChange={() => setNoDeath((v) => !v)} /> Trees cannot die</label>
        </div>

        <div className="card" style={{ display: 'grid', gap: 8 }}>
          <div className="row" style={{ flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            <label>Plot <input type="number" min={0} max={24} value={plotIdx} onChange={(e) => setPlotIdx(Math.max(0, Math.min(24, +e.target.value)))} style={{ width: 56 }} /></label>
            <select value={kind} onChange={(e) => setKind(e.target.value as Kind)}>
              {KINDS.map((k) => <option key={k} value={k}>{k}</option>)}
            </select>
            <button className="secondary" onClick={() => mine.current?.sync.dev(plotIdx, { type: 'devForce', kind })}>Force on plot</button>
            <button className="secondary" onClick={() => allPlots((s, i) => s.dev(i, { type: 'devForce', kind }))}>Force on all</button>
          </div>
          <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
            <button className="secondary" onClick={() => allPlots((s, i) => s.dev(i, { type: 'devRipe' }))}>🍎 Grow all trees</button>
            <button className="secondary" onClick={() => {
              allPlots((s, i) => s.dev(i, { type: 'devRipe' }));
              setTimeout(() => allPlots((s, i) => { for (let k = 0; k < content.fruitPerTree; k++) s.tap(i, 'seed', mine.current!.clock()); }), 300);
            }}>✅ Finish all 25</button>
          </div>
          <details open>
            <summary>Plot {plotIdx} live data</summary>
            <pre style={{ fontSize: 11, maxHeight: 320, overflow: 'auto', background: '#fff', padding: 6, borderRadius: 6, margin: 0 }}>{info.json}</pre>
          </details>
        </div>
      </div>
    </div>
  );
}
