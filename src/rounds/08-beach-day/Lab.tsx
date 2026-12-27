// Test page for /dev/round/beach-day: you + bot teammates on a fake network.
// Each bot packs its own cooler one snack at a time (using the solver), so you
// can try watching a teammate's cooler, skipping, going offline and the team end.
import { useEffect, useMemo, useState } from 'react';
import type { NetPlayer, RoundResult } from '../types';
import { createFakeNet } from '../../ui/fakeNet';
import { content } from './content';
import { Game } from './Game';
import { makeCooler, recordKey, rotated, solve, toRecord } from './logic';

const BOT_NAMES = ['Amy', 'Ben', 'Cal', 'Dee', 'Eli'];
const CAP_MS = 20 * 60_000;

export function Lab() {
  const [bots, setBots] = useState(2);
  const [botSec, setBotSec] = useState(3); // seconds per snack for the bots
  const [seed, setSeed] = useState('lab-1');
  const [runKey, setRunKey] = useState(0);
  const [result, setResult] = useState<RoundResult | null>(null);
  const [offline, setOffline] = useState<Record<string, boolean>>({});
  const [endNow, setEndNow] = useState(false);

  const run = useMemo(() => {
    const members: NetPlayer[] = [{ id: 'me', name: 'You', connected: true }, ...BOT_NAMES.slice(0, bots).map((n, i) => ({ id: `bot${i + 1}`, name: n, connected: true }))];
    const fake = createFakeNet({ teams: [{ id: 'lab', name: 'Lab', color: '#e8505b', symbol: '●', members }] });
    return { fake, members };
  }, [bots, runKey]);
  useEffect(() => { setResult(null); setOffline({}); setEndNow(false); }, [run]);

  // Bots: solve their own cooler, then place one snack every botSec seconds.
  useEffect(() => {
    const timers = run.members.slice(1).map((m) => {
      const net = run.fake.netFor(m.id);
      let pieces = makeCooler(content, seed, m.id);
      const plan = solve(content.cooler.rows, content.cooler.cols, pieces.map((p) => p.base)) ?? [];
      let i = 0;
      const total = content.cooler.rows * content.cooler.cols;
      return setInterval(() => {
        if (i >= pieces.length) return;
        const step = plan[i];
        pieces = pieces.map((p) => (p.id === pieces[i].id ? { ...p, rot: step.rot, at: { r: step.r, c: step.c } } : p));
        i++;
        const rec = toRecord(m.name, pieces, i >= pieces.length ? 1 : 0, total);
        net.updateShared(recordKey(m.id), () => rec).catch(() => {});
      }, botSec * 1000 + Math.random() * 1000);
    });
    return () => timers.forEach(clearInterval);
  }, [run, seed, botSec]);

  const myNet = useMemo(() => run.fake.netFor('me'), [run]);
  const toggleOffline = (id: string) => {
    const now = !offline[id];
    run.fake.setConnected(id, !now);
    setOffline((o) => ({ ...o, [id]: now }));
  };
  // Show the solver's answer for my cooler (to check it can be done).
  const mySolution = useMemo(() => {
    const pieces = makeCooler(content, seed, 'me');
    const sol = solve(content.cooler.rows, content.cooler.cols, pieces.map((p) => p.base));
    if (!sol) return 'NO SOLUTION (bug!)';
    const grid: string[][] = Array.from({ length: content.cooler.rows }, () => Array(content.cooler.cols).fill('·'));
    pieces.forEach((p, i) => rotated(p.base, sol[i].rot).forEach(([r, c]) => { grid[r + sol[i].r][c + sol[i].c] = content.pieces[p.look].emoji; }));
    return grid.map((row) => row.join('')).join('\n');
  }, [seed]);

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(320px, 420px) 1fr', gap: 12, padding: 12, height: '100dvh', boxSizing: 'border-box' }}>
      <div style={{ position: 'relative', border: '3px solid var(--ink)', borderRadius: 16, overflow: 'hidden', minHeight: 600 }}>
        <Game
          key={`${runKey}-${bots}-${seed}`}
          content={content} seed={seed} durationMs={CAP_MS} timeLeftMs={endNow ? 0 : CAP_MS} paused={false} untimed
          net={myNet} onFinish={(r) => { console.log('[beach-day] onFinish', r); setResult(r); }}
        />
      </div>
      <div style={{ display: 'grid', gap: 10, alignContent: 'start', fontSize: 16 }}>
        <h2 style={{ margin: 0 }}>🧊 Beach Day lab</h2>
        <label>Bot teammates <select value={bots} onChange={(e) => setBots(Number(e.target.value))}>{[0, 1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}</select></label>
        <label>Bot speed <select value={botSec} onChange={(e) => setBotSec(Number(e.target.value))}>{[1, 3, 6, 15].map((n) => <option key={n} value={n}>{n} s per snack</option>)}</select></label>
        <label>Seed <input value={seed} onChange={(e) => setSeed(e.target.value)} style={{ width: 120 }} /></label>
        <div className="row" style={{ gap: 6 }}>
          <button className="secondary small" onClick={() => setRunKey((k) => k + 1)}>Restart</button>
          <button className="secondary small" onClick={() => setSeed(`lab-${Math.floor(Math.random() * 1e6)}`)}>New seed</button>
          <button className="secondary small" onClick={() => setEndNow(true)}>Host: End now</button>
        </div>
        <div className="row" style={{ gap: 6 }}>
          {run.members.slice(1).map((m) => (
            <button key={m.id} className="secondary small" onClick={() => toggleOffline(m.id)}>{offline[m.id] ? '📴' : '🟢'} {m.name}</button>
          ))}
        </div>
        <div>
          <strong>Your cooler, solved by the solver:</strong>
          <pre style={{ fontSize: 22, lineHeight: 1.1, margin: '4px 0' }}>{mySolution}</pre>
        </div>
        {result && <div className="card" style={{ padding: 8, background: 'var(--sun)' }}><strong>onFinish:</strong> {result.score}/100 · {result.detail}<br />{result.awards?.join(' · ')}</div>}
      </div>
    </div>
  );
}
