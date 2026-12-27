// Dev-only test page: /dev/round/av-setup
// You + 0-5 tapping bots on one shared computer over the fake network, plus
// an optional rival team (one helpful bot) for the "other teams" view.
// Jump to any step, spawn a participant or the troll, fix everything, speed,
// fake lag, mute (as if the host pressed "Stop all sound"), live shared state.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { NetPlayer, NetTeam, RoundResult } from '../types';
import { createFakeNet } from '../../ui/fakeNet';
import { content } from './content';
import { Game } from './Game';
import { startBot } from './bots';
import type { Loc, Move, Page, PC } from './logic/types';
import { PC_KEY } from './sync';

const BOT_NAMES = ['Amy', 'Ben', 'Cy', 'Dee', 'Eli'];
const STEPS: { label: string; loc: Loc; page?: Page }[] = [
  { label: 'Desktop', loc: 'desktop' }, { label: 'Chrome', loc: 'browser', page: 'blank' },
  { label: 'Join page', loc: 'browser', page: 'join' }, { label: 'Youth Group join', loc: 'browser', page: 'baitJoin' }, { label: 'Youth Group (bait)', loc: 'bait' }, { label: 'Meeting', loc: 'meeting' },
];

export function Lab() {
  const [bots, setBots] = useState(0);
  const [helpful, setHelpful] = useState(0.7);
  const [rival, setRival] = useState(true);
  const [teamSize, setTeamSize] = useState(0); // 0 = real team size
  const [speed, setSpeed] = useState(1);
  const [lag, setLag] = useState(0);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [short, setShort] = useState(true);
  const [untimed, setUntimed] = useState(true); // the normal game: no timer (20 min hidden cap)
  const [wide, setWide] = useState(false); // laptop-sized stage instead of a phone
  const [runKey, setRunKey] = useState(0);
  const [result, setResult] = useState<RoundResult | null>(null);
  const [progress, setProgress] = useState('');
  const [shared, setShared] = useState<Record<string, unknown>>({});
  const durationMs = untimed ? 20 * 60_000 : content.introMs + content.playMs;
  const seed = `lab-${runKey}`;

  const speedRef = useRef(speed); speedRef.current = speed;
  const pausedRef = useRef(paused); pausedRef.current = paused;
  const run = useMemo(() => {
    const members: NetPlayer[] = [{ id: 'me', name: 'You', connected: true }, ...BOT_NAMES.slice(0, bots).map((n, i) => ({ id: `bot${i + 1}`, name: n, connected: true }))];
    const teams: NetTeam[] = [{ id: 'lab', name: 'Lab', color: '#e8505b', symbol: '●', members }];
    if (rival) teams.push({ id: 'rival', name: 'Rivals', color: '#2f7bf6', symbol: '▲', members: [{ id: 'rival1', name: 'Rex', connected: true }] });
    const fake = createFakeNet({ teams });
    let elapsed = 0, last = performance.now();
    const clock = () => {
      const now = performance.now();
      if (!pausedRef.current) elapsed += (now - last) * speedRef.current;
      last = now;
      return elapsed;
    };
    fake.setClock(clock);
    return { fake, members, clock, jumpTo: (ms: number) => { clock(); elapsed = Math.max(0, ms); }, jump: (ms: number) => { clock(); elapsed += ms; } };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bots, rival, runKey]);
  const myNet = useMemo(() => run.fake.netFor('me'), [run]);
  useEffect(() => { run.fake.setLag(lag); }, [run, lag]);
  useEffect(() => { setResult(null); setProgress(''); }, [run]);
  useEffect(() => myNet.onShared('lab', setShared), [myNet]);

  // Bots (and the rival) play on the same clock, in play time.
  const helpfulRef = useRef(helpful); helpfulRef.current = helpful;
  useEffect(() => {
    const playClock = () => run.clock() - content.introMs;
    const ids = [...run.members.slice(1).map((m) => m.id), ...(rival ? ['rival1'] : [])];
    const stops = ids.map((id) => startBot({ net: run.fake.netFor(id), content, seed, clock: playClock, helpful: id === 'rival1' ? 0.9 : helpfulRef.current }));
    return () => stops.forEach((s) => s());
  }, [run, seed, rival]);

  // Tagged with its run, so a restart never shows the old run's "time up" for a moment.
  const [left, setLeft] = useState({ run, ms: durationMs });
  useEffect(() => {
    const t = setInterval(() => setLeft({ run, ms: Math.max(0, durationMs - run.clock()) }), 200);
    return () => clearInterval(t);
  }, [run, durationMs]);
  const timeLeftMs = left.run === run ? left.ms : durationMs;

  const api = useRef<{ act: (m: Move) => boolean; view: () => PC | null } | null>(null);
  const dev = (m: Move) => api.current?.act(m);
  // For browser test scripts.
  useEffect(() => { (window as unknown as Record<string, unknown>).__avLab = { jumpTo: run.jumpTo, clock: run.clock, fake: run.fake, api: () => api.current }; }, [run]);

  const restart = () => setRunKey((k) => k + 1);
  const pc = shared[PC_KEY] as PC | undefined;
  return (
    <div style={{ display: 'flex', gap: 24, padding: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
      <div className="round-stage" style={{ width: wide ? 1310 : 375, height: wide ? 960 : short ? 553 : 667, border: '6px solid var(--ink)', borderRadius: 24, flex: 'none' }}>
        <Game key={`${runKey}-${bots}-${rival}-${teamSize}-${untimed}`} content={content} seed={seed} durationMs={durationMs}
          untimed={untimed} timeLeftMs={timeLeftMs} paused={paused} muted={muted} net={myNet}
          onProgress={(p, note) => setProgress(`${p}% · ${note ?? ''}`)}
          onFinish={(r) => { console.log('[av-setup] onFinish', r); setResult(r); }}
          lab={{ teamSize: teamSize || undefined, onApi: (a) => { api.current = a; } }} />
      </div>
      <div style={{ flex: 1, minWidth: 300, maxWidth: 560, display: 'grid', gap: 10, fontSize: 16 }}>
        <a href="/dev">← Dev</a>
        <h2 style={{ margin: 0 }}>Do AV lab</h2>
        <div className="row">
          <button onClick={restart}>↻ Restart</button>
          <button className="secondary" onClick={() => setPaused((p) => !p)}>{paused ? '▶ Play' : '⏸ Pause'}</button>
          <button className="secondary" onClick={() => run.jumpTo(Math.max(run.clock(), content.introMs))}>Skip intro</button>
          <button className="secondary" onClick={() => run.jump(30_000)}>+30 s</button>
          <button className="secondary" onClick={() => run.jumpTo(durationMs)}>End now (host)</button>
          <button className={muted ? 'danger' : 'secondary'} onClick={() => setMuted((m) => !m)}>{muted ? '🔇 Muted (host stop)' : '🔊 Sound on'}</button>
        </div>
        <div className="row" style={{ gap: 4 }}>
          Jump to:
          {STEPS.map((s) => <button key={s.label} className="secondary" style={{ padding: '4px 10px' }} onClick={() => dev({ type: 'devLoc', loc: s.loc, page: s.page })}>{s.label}</button>)}
        </div>
        <div className="row" style={{ gap: 4 }}>
          <button className="secondary" onClick={() => dev({ type: 'devSpawn' })}>+ Participant</button>
          <button className="secondary" onClick={() => dev({ type: 'devTroll' })}>+ Troll</button>
          <button onClick={() => dev({ type: 'devFix' })}>✅ Fix all</button>
        </div>
        <label className="row">Bots <select value={bots} onChange={(e) => setBots(Number(e.target.value))}>{[0, 1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}</select>
          helpful {Math.round(helpful * 100)}% <input type="range" min={0} max={1} step={0.1} value={helpful} onChange={(e) => setHelpful(Number(e.target.value))} /> <small className="muted">(restart)</small></label>
        <label className="row"><input type="checkbox" checked={rival} onChange={(e) => setRival(e.target.checked)} style={{ minHeight: 0 }} /> Rival team (for the "other teams" view)</label>
        <label className="row">Crowd for team size
          <select value={teamSize} onChange={(e) => setTeamSize(Number(e.target.value))}>
            <option value={0}>auto ({bots + 1})</option>{[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}
          </select> <small className="muted">(restart to apply)</small>
        </label>
        <label>Speed ×{speed.toFixed(2)}<br /><input type="range" min={0.25} max={6} step={0.25} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} style={{ width: '100%' }} /></label>
        <label>Fake lag {lag} ms<br /><input type="range" min={0} max={2000} step={100} value={lag} onChange={(e) => setLag(Number(e.target.value))} style={{ width: '100%' }} /></label>
        <label className="row"><input type="checkbox" checked={short} onChange={(e) => setShort(e.target.checked)} style={{ minHeight: 0 }} /> Short phone (375×553)</label>
        <label className="row"><input type="checkbox" checked={untimed} onChange={(e) => { setUntimed(e.target.checked); restart(); }} style={{ minHeight: 0 }} /> No timer (untimed, the normal game)</label>
        <label className="row"><input type="checkbox" checked={wide} onChange={(e) => setWide(e.target.checked)} style={{ minHeight: 0 }} /> Laptop-size stage (see the whole screen at 100%)</label>
        <div className="card" style={{ padding: 8 }}>
          <div><strong>Host sees:</strong> {progress || '–'}</div>
          {result && <div style={{ background: 'var(--sun)', padding: 4, borderRadius: 6 }}><strong>onFinish:</strong> {result.score}/100 · {result.detail}<br />{result.awards?.join(' · ')}<br />{JSON.stringify(result.stats)}</div>}
        </div>
        <details open>
          <summary>Live shared state (pc) · rev {pc?.rev ?? '–'}</summary>
          <pre style={{ fontSize: 11, maxHeight: 360, overflow: 'auto', background: '#fff', padding: 6, border: '2px solid var(--ink)', borderRadius: 8 }}>
            {pc ? JSON.stringify(pc, null, 1) : 'no computer yet'}
          </pre>
        </details>
      </div>
    </div>
  );
}
