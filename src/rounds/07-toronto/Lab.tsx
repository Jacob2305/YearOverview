// Dev-only test page: /dev/round/toronto
// Every phone of one team side by side (guesser, judge, teammates) over the
// fake network, with team sizes, turn length, time speed, jump to any turn,
// an auto-judge, offline toggles and the word list. ?tilt=1 = tilt test page.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { NetPlayer, NetTeam, RoundResult } from '../types';
import { createFakeNet } from '../../ui/fakeNet';
import { content, type TorontoContent } from './content';
import { Game } from './Game';
import { ResultView } from './ResultView';
import { TiltLab } from './TiltLab';
import { readTurn, turnKey } from './logic/cards';
import { judgeFor, liveTurn, makeOrder, makePlan, makeTimeline, momentAt, naturalMs, playStartMs, readPlan, turnCount } from './logic/turns';
import { checkWords, enabledWords } from './logic/words';
import { PLAN_KEY, sendAction } from './sync';

const NAMES = ['Emily', 'Josh', 'Jacob', 'Sarah', 'Isaac', 'Timothy'];
const COLORS = ['#e8505b', '#2d7dd2', '#3bb273', '#f4a259'];

export function Lab() {
  const tilt = new URLSearchParams(window.location.search).get('tilt') === '1';
  return tilt ? <TiltLab /> : <TeamLab />;
}

function TeamLab() {
  const [size, setSize] = useState(3);
  const [others, setOthers] = useState('');
  const [turnSec, setTurnSec] = useState(15);
  const [speed, setSpeed] = useState(1);
  const [paused, setPaused] = useState(false);
  const [lag, setLag] = useState(0);
  const [autoJudge, setAutoJudge] = useState(false);
  const [untimed, setUntimed] = useState(true);
  const [landscape, setLandscape] = useState(false);
  const [offline, setOffline] = useState<Record<string, boolean>>({});
  const [catOn, setCatOn] = useState<Record<string, boolean>>({});
  const [runKey, setRunKey] = useState(0);
  const [result, setResult] = useState<RoundResult | null>(null);
  const [shared, setShared] = useState<Record<string, unknown>>({});

  const otherSizes = useMemo(() => others.split(/[ ,]+/).map(Number).filter((n) => n >= 1 && n <= 6).slice(0, 3), [others]);
  const c: TorontoContent = useMemo(() => ({
    ...content,
    turnSeconds: turnSec,
    categories: content.categories.map((cat) => ({ ...cat, enabled: catOn[cat.id] ?? cat.enabled })),
  }), [turnSec, catOn]);
  const turns = turnCount([size, ...otherSizes]);
  // Untimed (as in the real game): a hidden 20 min safety cap, the round ends by
  // itself after the last turn. Timed: exactly the natural length.
  const durationMs = untimed ? 20 * 60_000 : naturalMs(c, turns);
  const seed = `lab-${runKey}`;

  const speedRef = useRef(speed); speedRef.current = speed;
  const pausedRef = useRef(paused); pausedRef.current = paused;
  const run = useMemo(() => {
    const members: NetPlayer[] = NAMES.slice(0, size).map((name, i) => ({ id: `p${i}`, name, connected: true }));
    const teams: NetTeam[] = [
      { id: 't1', name: 'Lab team', color: COLORS[0], symbol: '●', members },
      ...otherSizes.map((n, ti) => ({
        id: `t${ti + 2}`, name: `Team ${ti + 2}`, color: COLORS[ti + 1], symbol: '■',
        members: Array.from({ length: n }, (_, i) => ({ id: `o${ti}-${i}`, name: `Bot ${i + 1}`, connected: true })),
      })),
    ];
    const fake = createFakeNet({ teams });
    let elapsed = 0, last = performance.now();
    const clock = () => {
      const now = performance.now();
      if (!pausedRef.current) elapsed += (now - last) * speedRef.current;
      last = now;
      return elapsed;
    };
    fake.setClock(clock);
    return { fake, members, clock, jumpTo: (ms: number) => { clock(); elapsed = Math.max(0, ms); } };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size, otherSizes.join(','), runKey, turnSec, untimed]);
  const nets = useMemo(() => run.members.map((m) => run.fake.netFor(m.id)), [run]);
  useEffect(() => { run.fake.setLag(lag); }, [run, lag]);
  useEffect(() => { setResult(null); setOffline({}); }, [run]);
  useEffect(() => nets[0].onShared('t1', setShared), [nets]);
  useEffect(() => {
    for (const m of run.members) run.fake.setConnected(m.id, !offline[m.id]);
  }, [run, offline]);

  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setElapsed(run.clock()), 150);
    return () => clearInterval(t);
  }, [run]);
  const timeLeftMs = Math.max(0, durationMs - elapsed);

  // The same plan and roles the phones work out, for the labels and the auto-judge.
  const tl = useMemo(() => makeTimeline(c, turns, untimed ? 0 : durationMs), [c, turns, durationMs, untimed]);
  const fallback = useMemo(() => makePlan(makeOrder(seed, 't1', run.members.map((m) => m.id)), Object.fromEntries(run.members.map((m) => [m.id, m.name])), turns), [seed, run, turns]);
  const plan = readPlan(shared[PLAN_KEY]) ?? fallback;
  const m = momentAt(tl, elapsed);
  const focus = m.kind === 'ready' || m.kind === 'play' ? m.turn : turns - 1;
  const mates = nets[0].teammates;
  const judge = judgeFor(plan, focus, mates);
  const roleOf = (id: string) => (id === plan.seq[focus] ? '🙆 guesser' : id === judge ? '⚖️ judge' : '🗣️ teammate');

  // Auto-judge: the judge (or the guesser, alone) marks a word every 1.5-4 s of game time.
  const sharedRef = useRef(shared); sharedRef.current = shared;
  useEffect(() => {
    if (!autoJudge) return;
    let nextAt = run.clock() + 1500;
    const t = setInterval(() => {
      const now = run.clock();
      const lv = liveTurn(tl, now);
      if (!lv || lv.window !== 'open' || now < nextAt) return;
      nextAt = now + 1500 + Math.random() * 2500;
      const p = readPlan(sharedRef.current[PLAN_KEY]) ?? fallback;
      const who = judgeFor(p, lv.turn, nets[0].teammates) ?? p.seq[lv.turn];
      const net = nets.find((n) => n.me.id === who);
      if (!net) return;
      const card = readTurn(sharedRef.current[turnKey(lv.turn)]).c;
      sendAction(net, { turn: lv.turn, card, kind: Math.random() < 0.7 ? 'got' : 'pass' }, 'open');
    }, 100);
    return () => clearInterval(t);
  }, [autoJudge, run, nets, tl, fallback]);

  // For browser test scripts.
  useEffect(() => { (window as unknown as Record<string, unknown>).__trLab = { jumpTo: run.jumpTo, clock: run.clock, fake: run.fake, tl }; }, [run, tl]);

  const words = enabledWords(c);
  const problems = checkWords(c, turns);
  const restart = () => setRunKey((k) => k + 1);
  const phoneW = landscape ? 560 : 300, phoneH = landscape ? 300 : 560;

  return (
    <div style={{ position: 'fixed', inset: 0, overflow: 'auto' }}>
      <div style={{ display: 'grid', gap: 12, padding: 12 }}>
        <div className="row">
          <a href="/dev">← Dev</a>
          <h2 style={{ margin: 0 }}>Toronto lab</h2>
          <a href="?tilt=1" style={{ fontSize: 20, fontWeight: 800 }}>📱 Tilt test page</a>
          <a href="?generic=1">Solo (generic harness)</a>
        </div>
        <div className="row">
          <button onClick={restart}>↻ Restart</button>
          <button className="secondary" onClick={() => setPaused((p) => !p)}>{paused ? '▶ Play' : '⏸ Pause'}</button>
          <label className="row">Players <select value={size} onChange={(e) => setSize(Number(e.target.value))}>{[1, 2, 3, 4, 5, 6].map((n) => <option key={n}>{n}</option>)}</select></label>
          <label className="row">Other teams' sizes <input value={others} onChange={(e) => setOthers(e.target.value)} placeholder="e.g. 4, 2" style={{ width: 110 }} /></label>
          <label className="row">Turn <select value={turnSec} onChange={(e) => setTurnSec(Number(e.target.value))}>{[60, 30, 15, 8].map((n) => <option key={n} value={n}>{n} s</option>)}</select></label>
          <label className="row">Speed ×{speed}<input type="range" min={0.25} max={8} step={0.25} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} /></label>
          <label className="row">Lag {lag} ms<input type="range" min={0} max={2000} step={100} value={lag} onChange={(e) => setLag(Number(e.target.value))} /></label>
          <label className="row"><input type="checkbox" checked={autoJudge} onChange={(e) => setAutoJudge(e.target.checked)} style={{ width: 24, height: 24 }} /> Auto-judge</label>
          <label className="row"><input type="checkbox" checked={untimed} onChange={(e) => setUntimed(e.target.checked)} style={{ width: 24, height: 24 }} /> Untimed (20 min cap)</label>
          <label className="row"><input type="checkbox" checked={landscape} onChange={(e) => setLandscape(e.target.checked)} style={{ width: 24, height: 24 }} /> Sideways phones</label>
        </div>
        <div className="row" style={{ gap: 4 }}>
          <span>{turns} turns · {Math.round(tl.totalMs / 1000)} s{untimed ? ' (untimed)' : ''} · now {Math.round(elapsed / 1000)} s ({m.kind}{'turn' in m ? ` ${m.turn + 1}` : ''}) · Jump:</span>
          {Array.from({ length: turns }, (_, k) => (
            <span key={k} className="row" style={{ gap: 2 }}>
              <button className="secondary" style={{ padding: '4px 8px' }} onClick={() => run.jumpTo(playStartMs(tl, k) - tl.readyMs)}>T{k + 1} ready</button>
              <button className="secondary" style={{ padding: '4px 8px' }} onClick={() => run.jumpTo(playStartMs(tl, k))}>T{k + 1} play</button>
            </span>
          ))}
          <button className="secondary" style={{ padding: '4px 8px' }} onClick={() => run.jumpTo(Math.max(0, tl.totalMs - tl.endMs))}>End</button>
          <button className="secondary" style={{ padding: '4px 8px' }} onClick={() => run.jumpTo(run.clock() + 5000)}>+5 s</button>
        </div>

        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-start' }}>
          {run.members.map((p, i) => (
            <div key={p.id} style={{ display: 'grid', gap: 4 }}>
              <div className="row" style={{ justifyContent: 'space-between', fontWeight: 800 }}>
                <span>{p.name} · {roleOf(p.id)}{i === 0 ? ' · reporter' : ''}</span>
                <label className="row" style={{ gap: 4, fontWeight: 400 }}>
                  <input type="checkbox" checked={!offline[p.id]} onChange={(e) => setOffline((o) => ({ ...o, [p.id]: !e.target.checked }))} style={{ width: 20, height: 20, minHeight: 0 }} /> online
                </label>
              </div>
              <div className="round-stage" style={{ width: phoneW, height: phoneH, border: '6px solid var(--ink)', borderRadius: 24, opacity: offline[p.id] ? 0.4 : 1 }}>
                <Game
                  key={`${runKey}-${size}-${turnSec}-${others}-${untimed}`} content={c} seed={seed} durationMs={durationMs}
                  timeLeftMs={timeLeftMs} paused={paused} untimed={untimed} net={nets[i]} onProgress={() => {}}
                  onFinish={(r) => { if (i === 0) { console.log('[toronto] onFinish', r); setResult(r); } }}
                />
              </div>
            </div>
          ))}
        </div>

        {result && (
          <div className="card" style={{ maxWidth: 560, background: 'var(--sun)' }}>
            <strong>onFinish:</strong> {result.score}/100 · {result.detail}<br />{JSON.stringify(result.stats)}
            <div className="card" style={{ marginTop: 8 }}>
              <ResultView content={c} seed={seed} results={[{ teamId: 't1', name: 'Lab team', color: COLORS[0], symbol: '●', latest: result, best: result }]} />
            </div>
          </div>
        )}

        <details open={problems.length > 0}>
          <summary style={{ fontSize: 20, fontWeight: 800 }}>📚 Word list ({words.length} words on){problems.length ? ` · ⚠️ ${problems.length}` : ''}</summary>
          {problems.map((p) => <div key={p} style={{ background: 'var(--sun)', padding: 6, borderRadius: 8, margin: '4px 0' }}>⚠️ {p}</div>)}
          <div style={{ display: 'grid', gap: 8, maxWidth: 900 }}>
            {c.categories.map((cat) => (
              <div key={cat.id} className="card" style={{ padding: 8, opacity: cat.enabled ? 1 : 0.5 }}>
                <label className="row" style={{ fontWeight: 800 }}>
                  <input type="checkbox" checked={cat.enabled} onChange={(e) => setCatOn((o) => ({ ...o, [cat.id]: e.target.checked }))} style={{ width: 22, height: 22, minHeight: 0 }} />
                  {cat.emoji} {cat.label} ({cat.words.length}) {cat.enabled ? 'on' : 'off (this page only)'}
                </label>
                <div style={{ fontSize: 16 }}>{cat.words.map((w) => (c.refs[w] ? `${w} (${c.refs[w]})` : w)).join(' · ')}</div>
              </div>
            ))}
          </div>
          <p className="muted">Turning a category off here is just for this page. To change the game, edit <code>enabled</code> in content.ts.</p>
        </details>
        <details>
          <summary>Live shared data</summary>
          <pre style={{ fontSize: 11, maxHeight: 320, overflow: 'auto', background: '#fff', padding: 6, border: '2px solid var(--ink)', borderRadius: 8 }}>{JSON.stringify(shared, null, 1)}</pre>
        </details>
      </div>
    </div>
  );
}
