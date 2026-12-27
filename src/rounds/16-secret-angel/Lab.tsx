// Dev-only test page: /dev/round/secret-angel
// Left: the round on a 375×667 phone, you + 0-4 bots on one team over the fake network.
// Each bot types a few guesses (some wrong, judged by the real matcher), then taps
// "Complete overview" a few seconds after the host is named.
// Right: controls (bots, speed, time cap, lag, put a bot offline), a matcher test box,
// and a glasses-position tool: sliders over the photo that print the numbers for content.ts.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { NetPlayer, RoundNet, RoundResult } from '../types';
import { createFakeNet } from '../../ui/fakeNet';
import { content, type GlassesSpot } from './content';
import { Game } from './Game';
import { doneKey, judge, namedKey, teamStatus } from './logic';
import { css, GlassesPhoto } from './parts';
import { ResultView } from './ResultView';

const BOT_NAMES = ['Amy', 'Ben', 'Cy', 'Dee'];
// The round's safety cap: keep the same as playMs in config/game.config.ts.
const CAP_MS = 120_000;
// What bots type: wrong names sometimes, otherwise a right (or slightly misspelled) one.
const WRONG = ['Santa', 'Pastor', 'Uncle', 'Sammy', 'Daniel', 'Me'];
const RIGHT = ['Samuel', 'unc', 'Sam', 'Samual', 'UNC!'];
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

function startBot(net: RoundNet, speed: () => number, log: (line: string) => void) {
  let shared: Record<string, unknown> = {};
  const off = net.onShared(net.me.teamId, (s) => { shared = s; });
  let wait = 3000 + Math.random() * 5000;
  const t = setInterval(() => {
    wait -= 250 * speed();
    if (wait > 0) return;
    wait = 3000 + Math.random() * 5000;
    const status = teamStatus(shared, net.teammates);
    if (status.named) {
      if (!shared[doneKey(net.me.id)]) { net.setOnce(doneKey(net.me.id), true); log(`${net.me.name}: Complete overview`); }
      return;
    }
    const guess = pick(Math.random() < 0.6 ? WRONG : RIGHT);
    const v = judge(guess, content);
    log(`${net.me.name}: "${guess}" = ${v}`);
    if (v === 'right') net.setOnce(namedKey, { by: net.me.name });
  }, 250);
  return () => { clearInterval(t); off(); };
}

export function Lab() {
  const [bots, setBots] = useState(2);
  const [speed, setSpeed] = useState(1);
  const [lag, setLag] = useState(0);
  const [durationMs, setDurationMs] = useState(CAP_MS);
  const [runKey, setRunKey] = useState(0);
  const [result, setResult] = useState<RoundResult | null>(null);
  const [shared, setShared] = useState<Record<string, unknown>>({});
  const [offline, setOffline] = useState<Record<string, boolean>>({});
  const [log, setLog] = useState<string[]>([]);
  const [testText, setTestText] = useState('');

  const speedRef = useRef(speed); speedRef.current = speed;
  const run = useMemo(() => {
    const members: NetPlayer[] = [{ id: 'me', name: 'You', connected: true }, ...BOT_NAMES.slice(0, bots).map((n, i) => ({ id: `bot${i + 1}`, name: n, connected: true }))];
    const fake = createFakeNet({ teams: [{ id: 'lab', name: 'Lab', color: '#e8505b', symbol: '●', members }] });
    return { fake, members, startedAt: Date.now() };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bots, runKey]);
  const myNet = useMemo(() => run.fake.netFor('me'), [run]);
  useEffect(() => { run.fake.setLag(lag); }, [run, lag]);
  useEffect(() => { setResult(null); setOffline({}); setLog([]); }, [run]);
  useEffect(() => myNet.onShared('lab', setShared), [myNet]);
  useEffect(() => {
    const add = (line: string) => setLog((l) => [line, ...l].slice(0, 30));
    const stops = run.members.slice(1).map((m) => startBot(run.fake.netFor(m.id), () => speedRef.current, add));
    return () => stops.forEach((s) => s());
  }, [run]);

  const [timeLeftMs, setTimeLeftMs] = useState(durationMs);
  const [skipMs, setSkipMs] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTimeLeftMs(Math.max(0, durationMs - (Date.now() - run.startedAt) - skipMs)), 200);
    return () => clearInterval(t);
  }, [run, durationMs, skipMs]);
  useEffect(() => setSkipMs(0), [run]);

  const toggleOffline = (id: string) => {
    const now = !offline[id];
    run.fake.setConnected(id, !now);
    setOffline((o) => ({ ...o, [id]: now }));
  };
  const restart = () => setRunKey((k) => k + 1);

  return (
    <div style={{ display: 'flex', gap: 24, padding: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
      <div className="round-stage" style={{ width: 375, height: 667, border: '6px solid var(--ink)', borderRadius: 24, flex: 'none' }}>
        <Game key={`${runKey}-${bots}-${durationMs}`} content={content} seed={`lab-${runKey}`} durationMs={durationMs}
          timeLeftMs={timeLeftMs} paused={false} net={myNet}
          onProgress={(p, n) => console.log('[secret-angel] progress', p, n)}
          onFinish={(r) => { console.log('[secret-angel] onFinish', r); setResult(r); }} />
      </div>
      <div style={{ flex: 1, minWidth: 300, maxWidth: 560, display: 'grid', gap: 10, fontSize: 16 }}>
        <a href="/dev">← Dev</a>
        <h2 style={{ margin: 0 }}>Secret Angel lab</h2>
        <div className="row">
          <button onClick={restart}>↻ Restart</button>
          <button className="secondary" onClick={() => setSkipMs(Math.max(0, durationMs - (Date.now() - run.startedAt) - 5000))}>⏩ 5 s before the cap</button>
        </div>
        <label className="row">Bots <select value={bots} onChange={(e) => setBots(Number(e.target.value))}>{[0, 1, 2, 3, 4].map((n) => <option key={n}>{n}</option>)}</select></label>
        {bots > 0 && (
          <div className="row" style={{ gap: 4 }}>
            Online:
            {run.members.slice(1).map((m) => (
              <button key={m.id} className="secondary" style={{ padding: '4px 10px' }} onClick={() => toggleOffline(m.id)}>
                {offline[m.id] ? `📴 ${m.name}` : `🟢 ${m.name}`}
              </button>
            ))}
          </div>
        )}
        <label className="row">Time cap <select value={durationMs} onChange={(e) => { setDurationMs(Number(e.target.value)); restart(); }}>
          <option value={CAP_MS}>{CAP_MS / 1000} s (real)</option><option value={Math.round(CAP_MS * 0.15)}>×0.15 (simulate)</option>
        </select></label>
        <label>Bot speed ×{speed.toFixed(2)}<br /><input type="range" min={0.25} max={8} step={0.25} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} style={{ width: '100%' }} /></label>
        <label>Fake lag {lag} ms<br /><input type="range" min={0} max={2000} step={100} value={lag} onChange={(e) => setLag(Number(e.target.value))} style={{ width: '100%' }} /></label>
        <div className="card" style={{ padding: 8 }}>
          <strong>Try the matcher</strong>
          <div className="row">
            <input value={testText} onChange={(e) => setTestText(e.target.value)} placeholder="type a name" style={{ flex: 1, minWidth: 120 }} />
          </div>
          <div>{judge(testText, content)}</div>
        </div>
        {result && (
          <div className="card" style={{ padding: 8, background: 'var(--sun)' }}>
            <strong>onFinish:</strong> {result.score}/100 · {result.detail}
            <div style={{ marginTop: 8 }}>
              <ResultView content={content} seed="lab" results={[{ teamId: 'lab', name: 'Lab', color: '#e8505b', symbol: '●', latest: result, best: result }]} />
            </div>
          </div>
        )}
        <GlassesTool />
        <details open>
          <summary>Bot log</summary>
          <pre style={{ fontSize: 12, maxHeight: 200, overflow: 'auto', background: '#fff', padding: 6, border: '2px solid var(--ink)', borderRadius: 8 }}>{log.join('\n')}</pre>
        </details>
        <details>
          <summary>Live shared data</summary>
          <pre style={{ fontSize: 12, maxHeight: 240, overflow: 'auto', background: '#fff', padding: 6, border: '2px solid var(--ink)', borderRadius: 8 }}>{JSON.stringify(shared, null, 1)}</pre>
        </details>
      </div>
    </div>
  );
}

/** Sliders that move the glasses over the photo, and the line to paste into content.ts. */
function GlassesTool() {
  const [spot, setSpot] = useState<GlassesSpot>(content.glasses);
  const [flyKey, setFlyKey] = useState(0);
  const [flying, setFlying] = useState(false);
  const fly = () => {
    setFlyKey((k) => k + 1);
    setFlying(true);
    setTimeout(() => setFlying(false), content.flyMs + 100);
  };
  const slider = (key: keyof GlassesSpot, label: string, min: number, max: number, step: number) => (
    <label>{label}: {spot[key]}<br />
      <input type="range" min={min} max={max} step={step} value={spot[key]} style={{ width: '100%' }}
        onChange={(e) => setSpot((s) => ({ ...s, [key]: Number(e.target.value) }))} />
    </label>
  );
  const line = `glasses: { x: ${spot.x}, y: ${spot.y}, width: ${spot.width}, rotate: ${spot.rotate} } as GlassesSpot,`;
  return (
    <details open className="card" style={{ padding: 8 }}>
      <summary><strong>Glasses position</strong> (% of the photo box)</summary>
      <style>{css}</style>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 6 }}>
        {slider('x', 'x %', 0, 100, 0.1)}
        {slider('y', 'y %', 0, 100, 0.1)}
        {slider('width', 'width %', 2, 60, 0.1)}
        {slider('rotate', 'rotate °', -45, 45, 0.5)}
      </div>
      <div className="row" style={{ marginTop: 6 }}>
        <button className="secondary" onClick={fly}>▶ Play the spin-in</button>
        <button className="secondary" onClick={() => setSpot(content.glasses)}>Reset</button>
      </div>
      <div style={{ width: 340, maxWidth: '100%', margin: '8px auto', overflow: 'hidden' }}>
        <GlassesPhoto key={flyKey} src={content.photo} alt={content.caption} aspect={content.photoAspect} spot={spot}
          spotNoPhoto={content.glassesNoPhoto} showGlasses flying={flying} flyMs={content.flyMs} spins={content.spins} />
      </div>
      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
        <code style={{ flex: 1, fontSize: 13, background: '#fff', padding: 6, border: '2px solid var(--ink)', borderRadius: 8, overflowWrap: 'anywhere' }}>{line}</code>
        <button className="secondary" onClick={() => navigator.clipboard?.writeText(line)}>Copy</button>
      </div>
    </details>
  );
}
