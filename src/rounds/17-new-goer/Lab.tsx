// Dev-only test page: /dev/round/new-goer
// Left: the round on a 375×667 phone, you + 0-4 bots on one team over the fake network.
// Each bot guesses (some wrong, judged by the real matcher; after 3 wrong it taps Tell me!),
// picks Yes or No, then taps Done.
// Right: controls (bots, speed, End now, lag, put a bot offline), a matcher test box, the live shared data.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { NetPlayer, RoundNet, RoundResult } from '../types';
import { createFakeNet } from '../../ui/fakeNet';
import { content } from './content';
import { Game } from './Game';
import { judge, readRecord, recordKey, stageOf, withAnswer, withDone, withMiss, withWrong, type PlayerRecord } from './logic';
import { ResultView } from './ResultView';

const BOT_NAMES = ['Amy', 'Ben', 'Cy', 'Dee'];
// The round's safety cap (defaults.untimedCapMs in config/game.config.ts).
const CAP_MS = 20 * 60_000;
const WRONG = ['Daniel', 'Peter', 'Paul', 'Samuel', 'Pastor', 'Me'];
const RIGHT = ['Phillip', 'philip', 'Phil', 'Phillipp', 'PHIL!'];
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

function startBot(net: RoundNet, speed: () => number, log: (line: string) => void) {
  let shared: Record<string, unknown> = {};
  const off = net.onShared(net.me.teamId, (s) => { shared = s; });
  const key = recordKey(net.me.id);
  const save = (change: (cur: PlayerRecord | null) => PlayerRecord | undefined) => { net.updateShared<PlayerRecord>(key, change); };
  let wait = 2000 + Math.random() * 4000;
  const t = setInterval(() => {
    wait -= 250 * speed();
    if (wait > 0) return;
    wait = 2000 + Math.random() * 4000;
    const rec = readRecord(shared[key]);
    const stage = stageOf(rec);
    if (stage === 'question') {
      if ((rec?.w ?? 0) >= content.tellMeAfter) { save((c) => withAnswer(c, net.me.name, true)); log(`${net.me.name}: Tell me!`); return; }
      const guess = pick(Math.random() < 0.6 ? WRONG : RIGHT);
      const v = judge(guess, content);
      log(`${net.me.name}: "${guess}" = ${v}`);
      save((c) => (v === 'right' ? withAnswer(c, net.me.name, false) : withWrong(c, net.me.name)));
    } else if (stage === 'miss') {
      const m = Math.random() < 0.5 ? 'yes' : 'no';
      save((c) => withMiss(c, net.me.name, m)); log(`${net.me.name}: ${m}`);
    } else if (stage === 'reveal') {
      save((c) => withDone(c, net.me.name)); log(`${net.me.name}: Done`);
    }
  }, 250);
  return () => { clearInterval(t); off(); };
}

export function Lab() {
  const [bots, setBots] = useState(2);
  const [speed, setSpeed] = useState(1);
  const [lag, setLag] = useState(0);
  const [runKey, setRunKey] = useState(0);
  const [result, setResult] = useState<RoundResult | null>(null);
  const [shared, setShared] = useState<Record<string, unknown>>({});
  const [offline, setOffline] = useState<Record<string, boolean>>({});
  const [log, setLog] = useState<string[]>([]);
  const [testText, setTestText] = useState('');
  const [endNow, setEndNow] = useState(false);

  const speedRef = useRef(speed); speedRef.current = speed;
  const run = useMemo(() => {
    const members: NetPlayer[] = [{ id: 'me', name: 'You', connected: true }, ...BOT_NAMES.slice(0, bots).map((n, i) => ({ id: `bot${i + 1}`, name: n, connected: true }))];
    const fake = createFakeNet({ teams: [{ id: 'lab', name: 'Lab', color: '#e8505b', symbol: '●', members }] });
    return { fake, members };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bots, runKey]);
  const myNet = useMemo(() => run.fake.netFor('me'), [run]);
  useEffect(() => { run.fake.setLag(lag); }, [run, lag]);
  useEffect(() => { setResult(null); setOffline({}); setLog([]); setEndNow(false); }, [run]);
  useEffect(() => myNet.onShared('lab', setShared), [myNet]);
  useEffect(() => {
    const add = (line: string) => setLog((l) => [line, ...l].slice(0, 30));
    const stops = run.members.slice(1).map((m) => startBot(run.fake.netFor(m.id), () => speedRef.current, add));
    return () => stops.forEach((s) => s());
  }, [run]);

  const toggleOffline = (id: string) => {
    const now = !offline[id];
    run.fake.setConnected(id, !now);
    setOffline((o) => ({ ...o, [id]: now }));
  };
  const restart = () => setRunKey((k) => k + 1);

  return (
    <div style={{ display: 'flex', gap: 24, padding: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
      <div className="round-stage" style={{ width: 375, height: 667, border: '6px solid var(--ink)', borderRadius: 24, flex: 'none' }}>
        <Game key={`${runKey}-${bots}`} content={content} seed={`lab-${runKey}`} durationMs={CAP_MS} untimed
          timeLeftMs={endNow ? 0 : CAP_MS} paused={false} net={myNet}
          onProgress={(p, n) => console.log('[new-goer] progress', p, n)}
          onFinish={(r) => { console.log('[new-goer] onFinish', r); setResult(r); }} />
      </div>
      <div style={{ flex: 1, minWidth: 300, maxWidth: 560, display: 'grid', gap: 10, fontSize: 16 }}>
        <a href="/dev">← Dev</a>
        <h2 style={{ margin: 0 }}>New Goer lab</h2>
        <div className="row">
          <button onClick={restart}>↻ Restart</button>
          <button className="secondary" onClick={() => setEndNow(true)}>⏹ Host End now</button>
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
