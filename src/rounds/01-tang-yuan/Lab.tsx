// Dev-only test page: /dev/round/tang-yuan
// You + 0-5 cooking bots in one kitchen over the fake network, with a time
// speed slider, fake lag, spawn buttons, "spoil all pots" and the live state.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { NetPlayer, RoundResult } from '../types';
import { createFakeNet } from '../../ui/fakeNet';
import { content } from './content';
import { KitchenGame } from './Game';
import type { DevItem, Kitchen, RecipeId } from './logic/types';
import type { Engine } from './play/engine';
import { splitTime } from './play/timing';
import { startBot, type Claims } from './bots';

const BOT_NAMES = ['Mei', 'Jun', 'Ling', 'Hao', 'Yan'];
const ITEMS: DevItem[] = ['rawDough', 'kneadedDough', 'rawBeans', 'beans', 'sesame', 'beanFood', 'sesameFood', 'doubleFood', 'plate', 'beanDish', 'plainDish', 'dirtyPlate'];
const RECIPES: RecipeId[] = ['bean', 'sesame', 'double'];

export function Lab() {
  const [bots, setBots] = useState(2);
  const [players, setPlayers] = useState(0); // 0 = real team size
  const [speed, setSpeed] = useState(1);
  const [lag, setLag] = useState(0);
  const [drop, setDrop] = useState(0);
  const [paused, setPaused] = useState(false);
  const [durationMs, setDurationMs] = useState(content.tutorialMs + content.kitchenMs);
  const [runKey, setRunKey] = useState(0);
  const [short, setShort] = useState(true); // 375x553 (iPhone SE with browser bars)
  const [result, setResult] = useState<RoundResult | null>(null);
  const [offline, setOffline] = useState(false);
  const [narrow, setNarrow] = useState(window.innerWidth < 760);
  const [panelOpen, setPanelOpen] = useState(false);
  useEffect(() => {
    const r = () => setNarrow(window.innerWidth < 760);
    window.addEventListener('resize', r);
    return () => window.removeEventListener('resize', r);
  }, []);

  // ---- the fake network and the lab clock (speed + pause) ----
  const speedRef = useRef(speed); speedRef.current = speed;
  const pausedRef = useRef(paused); pausedRef.current = paused;
  const run = useMemo(() => {
    const members: NetPlayer[] = [{ id: 'me', name: 'You', connected: true }, ...BOT_NAMES.slice(0, bots).map((n, i) => ({ id: `bot${i + 1}`, name: n, connected: true }))];
    const fake = createFakeNet({ teams: [{ id: 'lab', name: 'Lab', color: '#e8505b', symbol: '●', members }] });
    let elapsed = 0, last = performance.now();
    const clock = () => {
      const now = performance.now();
      if (!pausedRef.current) elapsed += (now - last) * speedRef.current;
      last = now;
      return elapsed;
    };
    fake.setClock(clock);
    return { fake, members, clock, jump: (ms: number) => { elapsed = Math.max(0, elapsed + ms); } };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bots, runKey]);
  const myNet = useMemo(() => run.fake.netFor('me'), [run]);
  useEffect(() => { run.fake.setLag(lag); }, [run, lag]);
  useEffect(() => { run.fake.setDropRate(drop); }, [run, drop]);
  useEffect(() => { setResult(null); setOffline(false); }, [run]);

  // ---- bots ----
  const seed = `lab-${runKey}`;
  useEffect(() => {
    const { tutorialMs, kitchenMs, countdownMs } = splitTime(content, durationMs);
    const claims: Claims = new Map();
    const list = run.members.slice(1).map((m, i) =>
      startBot({ net: run.fake.netFor(m.id), content, seed, kitchenMs, tutorialMs, countdownMs, claims, index: i + 1 }));
    return () => list.forEach((b) => b.stop());
  }, [run, seed, durationMs]);

  // ---- time left for the game (from the lab clock) ----
  const [timeLeftMs, setTimeLeftMs] = useState(durationMs);
  useEffect(() => {
    const t = setInterval(() => setTimeLeftMs(Math.max(0, durationMs - run.clock())), 250);
    return () => clearInterval(t);
  }, [run, durationMs]);

  // ---- live state view ----
  const engine = useRef<Engine | null>(null);
  const [live, setLive] = useState<{ fps: number; k: Kitchen | null }>({ fps: 0, k: null });
  useEffect(() => {
    const t = setInterval(() => setLive({ fps: engine.current?.fps() ?? 0, k: engine.current?.view() ?? null }), 500);
    return () => clearInterval(t);
  }, []);

  // For browser test scripts.
  useEffect(() => { (window as unknown as Record<string, unknown>).__tyLab = { engine: () => engine.current, jump: run.jump, fake: run.fake }; }, [run]);

  const restart = () => setRunKey((k) => k + 1);
  const dev = (a: Parameters<Engine['devAct']>[0]) => engine.current?.devAct(a);
  const k = live.k;
  const { tutorialMs } = splitTime(content, durationMs);

  const game = (
    <KitchenGame
      key={`${runKey}-${bots}`}
      content={content}
      seed={seed}
      durationMs={durationMs}
      timeLeftMs={timeLeftMs}
      paused={paused}
      net={myNet}
      onProgress={() => {}}
      onFinish={(r) => { console.log('[tang-yuan] onFinish', r); setResult(r); }}
      lab={{ players: players || undefined, onEngine: (e) => { engine.current = e; } }}
    />
  );

  const panel = (
    <div style={{ display: 'grid', gap: 10, fontSize: 16 }}>
      <a href="/dev">← Dev</a>
      <h2 style={{ margin: 0 }}>Tang Yuan Kitchen lab</h2>
      <div className="row">
        <button onClick={restart}>↻ Restart</button>
        <button className="secondary" onClick={() => setPaused((p) => !p)}>{paused ? '▶ Play' : '⏸ Pause'}</button>
        <button className="secondary" onClick={() => run.jump(Math.max(0, tutorialMs - run.clock()))}>Skip tutorial</button>
        <button className="secondary" onClick={() => run.jump(30_000)}>+30 s</button>
      </div>
      <label className="row">Bots <select value={bots} onChange={(e) => setBots(Number(e.target.value))}>{[0, 1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}</select></label>
      <label className="row">Team size for stars
        <select value={players} onChange={(e) => setPlayers(Number(e.target.value))}>
          <option value={0}>auto ({bots + 1})</option>{[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}
        </select> <small className="muted">(restart to apply)</small>
      </label>
      <label className="row">Round <select value={durationMs} onChange={(e) => { setDurationMs(Number(e.target.value)); restart(); }}>
        <option value={content.tutorialMs + content.kitchenMs}>{content.tutorialMs / 1000} s tutorial + {content.kitchenMs / 60_000} min</option><option value={120_000}>2 min</option><option value={38_000}>38 s (×0.15)</option>
      </select></label>
      <label>Speed ×{speed.toFixed(2)}<br /><input type="range" min={0.25} max={4} step={0.25} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} style={{ width: '100%' }} /></label>
      <label>Fake lag {lag} ms<br /><input type="range" min={0} max={1000} step={50} value={lag} onChange={(e) => setLag(Number(e.target.value))} style={{ width: '100%' }} /></label>
      <label>Lost position messages {Math.round(drop * 100)}%<br /><input type="range" min={0} max={0.5} step={0.05} value={drop} onChange={(e) => setDrop(Number(e.target.value))} style={{ width: '100%' }} /></label>
      {bots > 0 && (
        <button className="secondary" onClick={() => { run.fake.setConnected('bot1', offline); setOffline(!offline); }}>
          {offline ? `Reconnect ${BOT_NAMES[0]}` : `Disconnect ${BOT_NAMES[0]}`}
        </button>
      )}
      <div>
        <strong>Spawn item</strong> (into your hands, else a free counter)
        <div className="row" style={{ gap: 4 }}>{ITEMS.map((it) => <button key={it} className="secondary" style={{ padding: '4px 8px' }} onClick={() => dev({ type: 'devSpawn', item: it })}>{it}</button>)}</div>
      </div>
      <div>
        <strong>Spawn order</strong>
        <div className="row" style={{ gap: 4 }}>{RECIPES.map((r) => <button key={r} className="secondary" style={{ padding: '4px 8px' }} onClick={() => dev({ type: 'devOrder', recipe: r })}>{r}</button>)}
          <button className="danger" style={{ padding: '4px 8px' }} onClick={() => dev({ type: 'devSpoil' })}>Spoil all pots</button></div>
      </div>
      <label className="row"><input type="checkbox" checked={short} onChange={(e) => setShort(e.target.checked)} style={{ minHeight: 0 }} /> Short phone (375×553)</label>
      <div className="card" style={{ padding: 8 }}>
        <div><strong>FPS</strong> {live.fps} · <strong>time</strong> {k ? (k.t / 1000).toFixed(1) : '–'} s · <strong>rev</strong> {k?.rev ?? '–'}</div>
        <div><strong>points</strong> {k?.points ?? 0} · served {k?.served ?? 0} · missed {k?.missed ?? 0}</div>
        <div><strong>plates</strong> clean {k?.plates ?? 0} · dirty {k?.dirty ?? 0} · coming back {k?.returns.length ?? 0} · washed {k?.washed ?? 0}</div>
        {result && <div style={{ background: 'var(--sun)', padding: 4, borderRadius: 6 }}><strong>onFinish:</strong> {result.score}/100 · {result.detail}</div>}
      </div>
      <details open={!narrow}>
        <summary>Live kitchen state</summary>
        <pre style={{ fontSize: 11, maxHeight: 320, overflow: 'auto', background: '#fff', padding: 6, border: '2px solid var(--ink)', borderRadius: 8 }}>
          {k ? JSON.stringify({ ...k, cfg: '…', plan: k.plan.slice(0, 20) + '…' }, null, 1) : 'no kitchen yet'}
        </pre>
      </details>
    </div>
  );

  if (narrow) {
    return (
      <div style={{ position: 'fixed', inset: 0, display: 'flex', flexDirection: 'column' }}>
        <div className="round-stage" style={{ flex: 1 }}>{game}</div>
        <button onClick={() => setPanelOpen((v) => !v)} style={{ position: 'fixed', top: 4, right: 4, zIndex: 100, padding: 0, width: 48, height: 48 }}>⚙</button>
        {panelOpen && <div style={{ position: 'fixed', inset: '56px 0 0 0', zIndex: 99, overflow: 'auto', background: 'var(--bg)', padding: 12 }}>{panel}</div>}
      </div>
    );
  }
  return (
    <div style={{ display: 'flex', gap: 24, padding: 16, alignItems: 'flex-start' }}>
      <div className="round-stage" style={{ width: 375, height: short ? 553 : 667, border: '6px solid var(--ink)', borderRadius: 24, background: 'var(--bg)', flex: 'none' }}>{game}</div>
      <div style={{ flex: 1, minWidth: 320, maxWidth: 560 }}>{panel}</div>
    </div>
  );
}
