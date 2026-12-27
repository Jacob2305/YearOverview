// Dev test page for the Hike (/dev/round/hike): bots, fake lag and dropped
// messages, start at any section, cannot-die mode, hitboxes, FPS, kill and
// back-to-checkpoint buttons, and a second team of bots to spectate.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { NetTeam, RoundResult } from '../types';
import { createFakeNet } from '../../ui/fakeNet';
import { content } from './content';
import { Game, type LabHooks } from './Game';
import { Bot, runBots } from './bots';
import { noLab, type HikerSim, type LabFlags } from './sim';

const BOT_NAMES = ['Ava', 'Ben', 'Cal', 'Dee', 'Eli', 'Fay', 'Gus'];
const OTHER_NAMES = ['Hal', 'Ivy', 'Jay'];

export function Lab() {
  const [botCount, setBotCount] = useState(3);
  const [lag, setLag] = useState(0);
  const [drop, setDrop] = useState(0);
  const [lengthS, setLengthS] = useState(260);
  // The real game is untimed: the length is then only a hidden 20 min safety cap.
  const [untimed, setUntimed] = useState(true);
  const durationS = untimed ? 1200 : lengthS;
  const [runKey, setRunKey] = useState(0);
  const [paused, setPaused] = useState(false);
  const [timeLeftMs, setTimeLeftMs] = useState(durationS * 1000);
  const [result, setResult] = useState<RoundResult | null>(null);
  const [progress, setProgress] = useState('');
  const [botOffline, setBotOffline] = useState(false);
  const [, force] = useState(0);
  const flags = useRef<LabFlags>({ ...noLab }).current;
  const mySim = useRef<HikerSim | null>(null);
  const botsRef = useRef<Bot[]>([]);

  // A fresh fake network + bots for every run.
  const run = useMemo(() => {
    const team = (id: string, name: string, color: string, symbol: string, names: string[]): NetTeam => ({
      id, name, color, symbol, members: names.map((n, i) => ({ id: `${id}-${i}-${n}`, name: n, connected: true })),
    });
    const mine = team('t1', 'Pine Cones', '#e85d75', '🌲', ['You', ...BOT_NAMES.slice(0, botCount)]);
    const other = team('t2', 'Acorns', '#3a86ff', '🌰', OTHER_NAMES);
    const fake = createFakeNet({ teams: [mine, other], lagMs: lag, dropRate: drop });
    const clock = { start: performance.now(), pausedAt: 0, pausedTotal: 0 };
    const elapsed = () => (clock.pausedAt || performance.now()) - clock.start - clock.pausedTotal;
    fake.setClock(elapsed);
    return { fake, mine, other, clock, elapsed, durationMs: durationS * 1000 };
    // Lag and drop change live below; a new run only for these:
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runKey, botCount, durationS]);

  useEffect(() => { run.fake.setLag(lag); }, [run, lag]);
  useEffect(() => { run.fake.setDropRate(drop); }, [run, drop]);

  // Pause: freeze the round clock.
  useEffect(() => {
    const k = run.clock;
    if (paused && !k.pausedAt) k.pausedAt = performance.now();
    if (!paused && k.pausedAt) { k.pausedTotal += performance.now() - k.pausedAt; k.pausedAt = 0; }
  }, [paused, run]);

  // The round timer shown to the Game.
  useEffect(() => {
    setResult(null);
    setTimeLeftMs(run.durationMs);
    const id = setInterval(() => setTimeLeftMs(Math.max(0, run.durationMs - run.elapsed())), 100);
    return () => clearInterval(id);
  }, [run]);

  // Bots (both teams). Bot flags follow the Lab, except they can die.
  useEffect(() => {
    const botFlags: LabFlags = {
      get startSection() { return flags.startSection; },
      get skipPractice() { return flags.skipPractice; },
      godMode: false, showHitboxes: false, fps: false, zoomOut: false,
    };
    const ids = [...run.mine.members.slice(1), ...run.other.members].map((m) => m.id);
    const bots = ids.map((id, n) => new Bot(content, run.fake.netFor(id), run.durationMs, botFlags, n));
    botsRef.current = bots;
    const stop = runBots(bots, () => mySim.current?.myS ?? null, () => run.clock.pausedAt > 0 || run.elapsed() >= run.durationMs);
    return () => { stop(); botsRef.current = []; };
  }, [run, flags]);

  useEffect(() => {
    const first = botsRef.current[0];
    if (!first) return;
    first.offline = botOffline;
    run.fake.setConnected(run.mine.members[1]?.id ?? '', !botOffline);
  }, [botOffline, run]);

  const hooks: LabHooks = useMemo(() => ({ flags, onSim: (s) => { mySim.current = s; (window as unknown as { hikeSim?: unknown }).hikeSim = s; } }), [flags]);
  const net = useMemo(() => run.fake.netFor(run.mine.members[0].id), [run]);

  const restartRun = () => { setPaused(false); setBotOffline(false); setRunKey((k) => k + 1); };
  const toggle = (key: 'godMode' | 'showHitboxes' | 'fps' | 'skipPractice' | 'zoomOut') => { flags[key] = !flags[key]; force((n) => n + 1); };
  const myTeamBots = () => botsRef.current.filter((b) => b.sim.net.me.teamId === 't1');
  const [jump, setJump] = useState(0);
  // Jump to an encounter (after practice). Tick "Cannot die" first to look around safely.
  const jumpTo = (withBots: boolean) => {
    const en = content.encounters[jump];
    mySim.current?.teleport(en.x, en.y);
    if (withBots) myTeamBots().forEach((b, i) => b.sim.teleport(en.x + ((i % 3) - 1) * 26, en.y - 30 - Math.floor(i / 3) * 26));
  };

  return (
    // Its own scroll box: the game locks page scrolling while it runs.
    <div style={{ position: 'fixed', inset: 0, overflowY: 'auto', display: 'flex', flexWrap: 'wrap', gap: 16, padding: 12, alignItems: 'flex-start', alignContent: 'flex-start' }}>
      <div className="round-stage" style={{ width: 'min(375px, 100%)', height: 'min(700px, 78vh)', border: '6px solid var(--ink)', borderRadius: 28 }}>
        <Game
          key={runKey + '-' + botCount + '-' + durationS}
          content={content}
          seed="lab"
          durationMs={run.durationMs}
          timeLeftMs={timeLeftMs}
          paused={paused}
          untimed={untimed}
          net={net}
          lab={hooks}
          onProgress={(p, note) => setProgress(`${p}% · ${note ?? ''}`)}
          onFinish={(r) => setResult(r)}
        />
      </div>

      <div style={{ flex: 1, minWidth: 300, maxWidth: 460, display: 'grid', gap: 10 }}>
        <a href="/dev">← Dev</a>
        <h2 style={{ margin: 0 }}>Hike lab</h2>
        <div className="card" style={{ display: 'grid', gap: 8 }}>
          <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
            <button onClick={restartRun}>↻ New run</button>
            <button className="secondary" onClick={() => setPaused((p) => !p)}>{paused ? '▶ Resume' : '⏸ Pause'}</button>
            <button className="secondary" onClick={() => { run.clock.start -= Math.max(0, run.durationMs - run.elapsed()); }}>⏹ Time up (host End now)</button>
          </div>
          <div><strong>{Math.ceil(timeLeftMs / 1000)}s</strong> left{untimed ? ' (hidden cap)' : ''} · host sees: {progress || '–'}</div>
          {result && <div style={{ background: 'var(--sun)', padding: 6, borderRadius: 8 }}><strong>Score {result.score}</strong> · {result.detail}</div>}
        </div>

        <div className="card" style={{ display: 'grid', gap: 8 }}>
          <label>Bots on my team: <strong>{botCount}</strong>
            <input type="range" min={0} max={7} value={botCount} onChange={(e) => setBotCount(+e.target.value)} style={{ width: '100%' }} />
          </label>
          <label>Fake lag: <strong>{lag} ms</strong>
            <input type="range" min={0} max={500} step={25} value={lag} onChange={(e) => setLag(+e.target.value)} style={{ width: '100%' }} />
          </label>
          <label>Dropped position messages: <strong>{Math.round(drop * 100)}%</strong>
            <input type="range" min={0} max={0.5} step={0.05} value={drop} onChange={(e) => setDrop(+e.target.value)} style={{ width: '100%' }} />
          </label>
          <label><input type="checkbox" checked={untimed} onChange={() => setUntimed((u) => !u)} /> Untimed (like the real game; new run)</label>
          <label>Round length (timed only):{' '}
            <select value={lengthS} disabled={untimed} onChange={(e) => setLengthS(+e.target.value)}>
              <option value={260}>260 s (real)</option>
              <option value={120}>120 s</option>
              <option value={60}>60 s</option>
            </select>
          </label>
          <label>Start at section:{' '}
            <select value={flags.startSection} onChange={(e) => { flags.startSection = +e.target.value; force((n) => n + 1); mySim.current?.respawnNow(); }}>
              <option value={0}>1 · Nice walk</option>
              <option value={1}>2 · GPS lost</option>
              <option value={2}>3 · Almost there</option>
            </select>
          </label>
          <div className="row" style={{ flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            <label>Jump to:{' '}
              <select value={jump} onChange={(e) => setJump(+e.target.value)}>
                {content.encounters.map((en, i) => <option key={en.name} value={i}>{en.name}</option>)}
              </select>
            </label>
            <button className="secondary" onClick={() => jumpTo(false)}>Go</button>
            <button className="secondary" onClick={() => jumpTo(true)}>Go with my bots</button>
          </div>
          <label><input type="checkbox" checked={flags.skipPractice} onChange={() => { toggle('skipPractice'); restartRun(); }} /> Skip practice (new run)</label>
          <label><input type="checkbox" checked={flags.godMode} onChange={() => toggle('godMode')} /> Cannot die</label>
          <label><input type="checkbox" checked={flags.showHitboxes} onChange={() => toggle('showHitboxes')} /> Show hitboxes and trigger areas</label>
          <label><input type="checkbox" checked={flags.fps} onChange={() => toggle('fps')} /> FPS counter</label>
          <label><input type="checkbox" checked={!!flags.zoomOut} onChange={() => toggle('zoomOut')} /> Zoomed-out map</label>
          <label><input type="checkbox" checked={botOffline} disabled={botCount === 0} onChange={() => setBotOffline((b) => !b)} /> First bot disconnected</label>
        </div>

        <div className="card row" style={{ flexWrap: 'wrap', gap: 6 }}>
          <button className="danger" onClick={() => mySim.current?.killMe('squash')}>💀 Kill me</button>
          <button className="danger" onClick={() => { myTeamBots().forEach((b) => b.sim.killMe('launch')); mySim.current?.killMe('bush'); }}>💀 Kill team</button>
          <button className="secondary" onClick={() => mySim.current?.respawnNow()}>⟲ Back to my checkpoint</button>
        </div>
        <p className="muted" style={{ margin: 0 }}>
          Everyone respawns at their own checkpoint (🚩 flags and rest stops). Spectate: reach the top (Jump to E19), then use ◀ ▶ or swipe, and "Other team" to watch the 3 Acorns bots.
        </p>
      </div>
    </div>
  );
}
