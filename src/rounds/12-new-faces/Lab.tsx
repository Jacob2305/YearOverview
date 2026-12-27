// Dev-only test page: /dev/round/new-faces
// You + 0-5 bots on one team over the fake network. Each bot answers the
// question after a while (sometimes after the hint), then bowls frames with
// random-ish throws through the same physics until a spare/strike or out of frames.
// Also: "Jump to bowling", and a pin cut-out preview to tune content.pinCut.outline.
import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import type { NetPlayer, RoundNet, RoundResult } from '../types';
import { createFakeNet } from '../../ui/fakeNet';
import { content } from './content';
import { Game } from './Game';
import { ALL_PINS, frameResult, knockedIds, simulateRoll, standingIds, throwFromDrag } from './logic/bowling';
import { isDone, newerRecord, recordKey, withAnswer, withFrame, withHint, type PlayerRecord } from './logic/progress';
import { loadPinSprite, outlineBox } from './pinArt';

const BOT_NAMES = ['Amy', 'Ben', 'Cy', 'Dee', 'Eli'];
// The round's time cap: keep the same as playMs in config/game.config.ts.
const CAP_MS = 180_000;

/** A bot: question after 4-20 s, then one ball every 3-6 s (of play clock). */
function startBot(net: RoundNet, clock: () => number) {
  const key = recordKey(net.me.id);
  let rec: PlayerRecord | null = null;
  let nextAt = clock() + 4000 + Math.random() * 16000;
  let rolls: number[] = [];
  let standing = [...ALL_PINS];
  const off = net.onShared(net.me.teamId, (s) => { rec = newerRecord((s[key] as PlayerRecord | undefined) ?? null, rec); });
  const save = (change: (cur: PlayerRecord | null) => PlayerRecord | undefined) => {
    const next = change(rec);
    if (next) rec = next;
    net.updateShared<PlayerRecord>(key, change);
  };
  const t = setInterval(() => {
    if (clock() < nextAt || isDone(rec, content)) return;
    nextAt = clock() + 3000 + Math.random() * 3000;
    if (!rec?.s) {
      if (!rec?.h && Math.random() < 0.3) { save((cur) => withHint(cur, net.me.name)); return; }
      save((cur) => withAnswer(cur, net.me.name, false));
      return;
    }
    const th = throwFromDrag(content.lane, ((Math.random() * 2 - 1) * 30 * Math.PI) / 180, 0.3 + Math.random() * 0.7);
    const r = simulateRoll(content.lane, standing, th);
    rolls = [...rolls, knockedIds(r).length];
    standing = standingIds(r);
    const f = frameResult(rolls, content.ballsPerFrame);
    if (f) {
      save((cur) => withFrame(cur, net.me.name, content, f));
      rolls = []; standing = [...ALL_PINS];
    }
  }, 200);
  return () => { clearInterval(t); off(); };
}

export function Lab() {
  const [bots, setBots] = useState(3);
  const [speed, setSpeed] = useState(1);
  const [lag, setLag] = useState(0);
  const [paused, setPaused] = useState(false);
  const [noPhoto, setNoPhoto] = useState(false);
  const [durationMs, setDurationMs] = useState(CAP_MS);
  const [runKey, setRunKey] = useState(0);
  const [result, setResult] = useState<RoundResult | null>(null);
  const [shared, setShared] = useState<Record<string, unknown>>({});
  const [offline, setOffline] = useState<Record<string, boolean>>({});
  const c = useMemo(() => (noPhoto ? { ...content, photo: '/private-photos/missing.jpeg' } : content), [noPhoto]);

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
    return { fake, members, clock, jumpTo: (ms: number) => { clock(); elapsed = Math.max(0, ms); } };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bots, runKey]);
  const myNet = useMemo(() => run.fake.netFor('me'), [run]);
  useEffect(() => { run.fake.setLag(lag); }, [run, lag]);
  useEffect(() => { setResult(null); setOffline({}); }, [run]);
  useEffect(() => myNet.onShared('lab', setShared), [myNet]);
  useEffect(() => {
    const stops = run.members.slice(1).map((m) => startBot(run.fake.netFor(m.id), run.clock));
    return () => stops.forEach((s) => s());
  }, [run]);

  const [timeLeftMs, setTimeLeftMs] = useState(durationMs);
  useEffect(() => {
    const t = setInterval(() => setTimeLeftMs(Math.max(0, durationMs - run.clock())), 200);
    return () => clearInterval(t);
  }, [run, durationMs]);

  const toggleOffline = (id: string) => {
    const now = !offline[id];
    run.fake.setConnected(id, !now);
    setOffline((o) => ({ ...o, [id]: now }));
  };
  const jumpToBowling = () => myNet.updateShared<PlayerRecord>(recordKey('me'), (cur) => withAnswer(cur, 'You', false));

  // For browser test scripts.
  useEffect(() => { (window as unknown as Record<string, unknown>).__nfLab = { jumpTo: run.jumpTo, clock: run.clock, fake: run.fake, jumpToBowling }; });

  const restart = () => setRunKey((k) => k + 1);
  return (
    <div style={{ display: 'flex', gap: 24, padding: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
      <div className="round-stage" style={{ width: 375, height: 600, border: '6px solid var(--ink)', borderRadius: 24, flex: 'none' }}>
        <Game key={`${runKey}-${bots}-${durationMs}-${noPhoto}`} content={c} seed={`lab-${runKey}`} durationMs={durationMs}
          timeLeftMs={timeLeftMs} paused={paused} net={myNet} onProgress={() => {}}
          onFinish={(r) => { console.log('[new-faces] onFinish', r); setResult(r); }} />
      </div>
      <div style={{ flex: 1, minWidth: 300, maxWidth: 640, display: 'grid', gap: 10, fontSize: 16 }}>
        <a href="/dev">← Dev</a>
        <h2 style={{ margin: 0 }}>New Faces lab</h2>
        <div className="row">
          <button onClick={restart}>↻ Restart</button>
          <button className="secondary" onClick={() => setPaused((p) => !p)}>{paused ? '▶ Play' : '⏸ Pause'}</button>
          <button className="secondary" onClick={jumpToBowling}>🎳 Jump to bowling</button>
          <button className="secondary" onClick={() => run.jumpTo(durationMs - 10_000)}>⏩ 10 s before the cap</button>
        </div>
        <label className="row">Bots <select value={bots} onChange={(e) => setBots(Number(e.target.value))}>{[0, 1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}</select></label>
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
        <label className="row"><input type="checkbox" checked={noPhoto} onChange={(e) => setNoPhoto(e.target.checked)} /> Pretend the photo is missing (fallback pins + hint placeholder)</label>
        <label className="row">Time cap <select value={durationMs} onChange={(e) => { setDurationMs(Number(e.target.value)); restart(); }}>
          <option value={CAP_MS}>{CAP_MS / 1000} s (real)</option><option value={Math.round(CAP_MS * 0.15)}>×0.15 (simulate)</option>
        </select></label>
        <label>Bot speed ×{speed.toFixed(2)}<br /><input type="range" min={0.25} max={8} step={0.25} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} style={{ width: '100%' }} /></label>
        <label>Fake lag {lag} ms<br /><input type="range" min={0} max={2000} step={100} value={lag} onChange={(e) => setLag(Number(e.target.value))} style={{ width: '100%' }} /></label>
        {result && <div className="card" style={{ padding: 8, background: 'var(--sun)' }}><strong>onFinish:</strong> {result.score}/100 · {result.detail}<br />{result.awards?.join(' · ')}<br />{JSON.stringify(result.stats)}</div>}
        <PinPreview />
        <details>
          <summary>Live shared data</summary>
          <pre style={{ fontSize: 11, maxHeight: 320, overflow: 'auto', background: '#fff', padding: 6, border: '2px solid var(--ink)', borderRadius: 8 }}>{JSON.stringify(shared, null, 1)}</pre>
        </details>
      </div>
    </div>
  );
}

/** The whole photo with the pin outline drawn over it, plus the cut-out at pin sizes. Edit the outline here, then copy it into content.ts. */
function PinPreview() {
  const [text, setText] = useState(() => JSON.stringify(content.pinCut.outline));
  const [clicked, setClicked] = useState('');
  const outline = useMemo(() => {
    try {
      const v = JSON.parse(text);
      return Array.isArray(v) && v.every((p) => Array.isArray(p) && p.length === 2) ? (v as [number, number][]) : null;
    } catch { return null; }
  }, [text]);
  const [cut, setCut] = useState('');
  useEffect(() => {
    if (!outline) return;
    let alive = true;
    loadPinSprite({ ...content, pinCut: { ...content.pinCut, outline } }).then((s) => { if (alive) setCut(s ? s.toDataURL() : ''); });
    return () => { alive = false; };
  }, [outline]);
  const size = content.pinCut.imageSize;
  const box = outline ? outlineBox(outline) : null;
  const onClick = (e: MouseEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setClicked(`[${Math.round(((e.clientX - r.left) / r.width) * size)}, ${Math.round(((e.clientY - r.top) / r.height) * size)}]`);
  };
  return (
    <div className="card" style={{ padding: 8, display: 'grid', gap: 6 }}>
      <strong>Pin cut-out (content.pinCut.outline)</strong>
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <svg viewBox={`0 0 ${size} ${size}`} width={320} height={320} onClick={onClick} style={{ border: '2px solid var(--ink)', cursor: 'crosshair', background: '#ccc' }}>
          <image href={content.photo} width={size} height={size} />
          {box && <rect x={box.x} y={box.y} width={box.w} height={box.h} fill="none" stroke="#00e5ff" strokeWidth={6} strokeDasharray="20 14" />}
          {outline && <polygon points={outline.map((p) => p.join(',')).join(' ')} fill="rgba(255,0,200,0.15)" stroke="#ff00c8" strokeWidth={8} />}
          {outline?.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={14} fill="#ff00c8" />)}
        </svg>
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', background: '#e9b872', padding: 8, borderRadius: 8 }}>
          {cut ? [200, 100, content.pinCut.pinHeightPx].map((h) => <img key={h} src={cut} alt="" style={{ height: h }} />) : <span>(no photo)</span>}
        </div>
      </div>
      <div>Click the photo to read a point: <code>{clicked || '-'}</code></div>
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} style={{ fontFamily: 'monospace', fontSize: 12 }} />
      {!outline && <div style={{ color: 'var(--bad)' }}>Not valid: use [[x, y], [x, y], …]</div>}
    </div>
  );
}
