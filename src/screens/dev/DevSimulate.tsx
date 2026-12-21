// /dev/simulate — a full room on the local emulator with fake players and fast timers.
// Needs `npm run emulators` running in another terminal.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { gameConfig } from '../../config/game.config';
import { HostScreen } from '../host/HostScreen';
import { startBot, type Bot } from './bots';

const BOT_NAMES = ['Ava', 'Ben', 'Chloe', 'Dan', 'Esther', 'Felix', 'Grace', 'Henry', 'Iris', 'Jonah', 'Kai', 'Lydia', 'Micah', 'Nora', 'Owen', 'Ruth'];

export function DevSimulate() {
  const [code, setCode] = useState<string | null>(null);
  const [bots, setBots] = useState<Bot[]>([]);
  const [count, setCount] = useState(9);
  const [phones, setPhones] = useState(2);
  const [log, setLog] = useState<string[]>([]);
  const [, tick] = useState(0);
  const botsRef = useRef<Bot[]>([]);
  botsRef.current = bots;

  const say = useCallback((m: string) => setLog((l) => [m, ...l].slice(0, 30)), []);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(t); }, []);
  useEffect(() => () => botsRef.current.forEach((b) => b.stop()), []);

  async function addBots(n: number) {
    if (!code) return;
    const used = new Set(botsRef.current.map((b) => b.name));
    const names = BOT_NAMES.filter((x) => !used.has(x)).slice(0, n);
    for (const name of names) {
      try {
        const b = await startBot(code, name, say);
        setBots((list) => [...list, b]);
      } catch (e) {
        say(`Could not start bot ${name}: ${e}`);
      }
    }
  }

  return (
    <div>
      <div className="row" style={{ padding: 12, gap: 12, background: 'var(--card)', borderBottom: '3px solid var(--ink)' }}>
        <Link to="/dev">← Dev</Link>
        <strong>🧪 Simulate</strong>
        <span className="muted">Timers ×{gameConfig.devTimerFactor}. Run <code>npm run emulators</code> first.</span>
        {code && <>
          <label className="row">Bots <input type="number" value={count} min={1} max={16} onChange={(e) => setCount(Number(e.target.value))} style={{ width: 80 }} /></label>
          <button className="secondary" onClick={() => addBots(count - bots.length)} disabled={bots.length >= count}>🤖 Add bots</button>
          <label className="row">Fake phones <input type="number" value={phones} min={0} max={4} onChange={(e) => setPhones(Number(e.target.value))} style={{ width: 80 }} /></label>
        </>}
      </div>

      <div style={{ display: 'flex', alignItems: 'flex-start' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <HostScreen timerFactor={gameConfig.devTimerFactor} storageKey="cbm-dev-sim-room" onCode={setCode} />
        </div>

        {code && (
          <div style={{ width: 400, padding: 12, display: 'grid', gap: 12, borderLeft: '3px solid var(--ink)' }}>
            {Array.from({ length: phones }, (_, i) => (
              <div key={i}>
                <div className="muted">📱 Fake phone {i + 1} (you control it)</div>
                <iframe
                  title={`phone ${i + 1}`}
                  src={`/play?code=${code}&dev=Phone${i + 1}`}
                  style={{ width: 375, height: 667, border: '6px solid var(--ink)', borderRadius: 28, background: 'var(--bg)' }}
                />
              </div>
            ))}
            <div className="card" style={{ fontSize: 16 }}>
              <strong>🤖 Bots</strong>
              {bots.map((b) => (
                <div key={b.uid} className="row" style={{ justifyContent: 'space-between' }}>
                  <span>{b.name}: <span className="muted">{b.status()}</span></span>
                  <button className="secondary" onClick={b.pass}>Pass</button>
                </div>
              ))}
              {!bots.length && <div className="muted">No bots yet.</div>}
            </div>
            <div className="card" style={{ fontSize: 14, maxHeight: 240, overflow: 'auto' }}>
              {log.map((l, i) => <div key={i}>{l}</div>)}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
