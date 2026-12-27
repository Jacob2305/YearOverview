// /solo: TEMPORARY test page (owner's request, remove before game day).
// Play the whole game alone on one phone with no host screen: it makes a
// private room, joins you as the only player (and leader) of a team of one,
// starts the game, and runs the host's timers here in the same tab.
// To remove: delete this file, its route in App.tsx and the button in Home.tsx.
import { useEffect, useMemo, useRef, useState } from 'react';
import { teamsConfig } from '../config/teams.config';
import { getPlan } from '../core/plan';
import {
  applyUpdates, buildShuffleTeams, buildStartGame, createRoom, ensureSignedIn, getFb,
  joinRoom, playersList, teamIds, useRoom,
} from '../core/room';
import { useHostEngine } from '../core/room/useHostEngine';
import { PlayerScreen } from './player/PlayerScreen';

const ROOM_KEY = 'cbm-solo-room';
const SPEEDS = [
  { factor: 1, label: 'Real timers' },
  { factor: 0.5, label: 'Half time' },
];

export function SoloTest() {
  const fb = getFb();
  const [code, setCode] = useState<string | null>(() => localStorage.getItem(ROOM_KEY));
  const [name, setName] = useState('');
  const [factor, setFactor] = useState(1);
  const [startAt, setStartAt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const room = useRoom(fb.db, code);
  const startedFor = useRef<string | null>(null); // start each room only once
  const plan = useMemo(() => getPlan(room?.meta.timerFactor ?? factor), [room?.meta.timerFactor, factor]);

  // This tab is the host too: it moves the team along (timers, ready taps, next stop).
  useHostEngine(fb.db, code, room, plan);

  // The solo room was deleted: back to the form.
  useEffect(() => {
    if (code && room === null) { localStorage.removeItem(ROOM_KEY); setCode(null); }
  }, [code, room]);

  // Once you have joined: a team of one, then start at the chosen stop.
  useEffect(() => {
    if (!code || !room || room.state.phase !== 'lobby' || playersList(room).length === 0) return;
    if (teamIds(room).length === 0) {
      applyUpdates(fb.db, code, buildShuffleTeams(room, { targetSize: teamsConfig.targetTeamSize, minSize: 1, styles: teamsConfig.teams }));
      return;
    }
    if (startedFor.current === code) return;
    startedFor.current = code;
    applyUpdates(fb.db, code, buildStartGame(room, plan, startAt));
  }, [code, room, plan, startAt, fb.db]);

  async function start() {
    const n = name.trim().slice(0, 20);
    if (!n) return setError('Type your first name.');
    setBusy(true);
    setError('');
    try {
      await ensureSignedIn(fb);
      const c = await createRoom(fb, factor);
      await joinRoom(fb, c, n);
      localStorage.setItem('cbm-player', JSON.stringify({ code: c, name: n })); // the phone screen rejoins from this
      localStorage.setItem(ROOM_KEY, c);
      setCode(c);
    } catch (e) {
      setError(`Could not start: ${e}`);
    }
    setBusy(false);
  }

  function quit() {
    localStorage.removeItem(ROOM_KEY);
    localStorage.removeItem('cbm-player');
    window.location.href = '/solo';
  }

  if (code && room && room.state.phase !== 'lobby') {
    return (
      <>
        <PlayerScreen />
        <button className="secondary small" onClick={quit}
          style={{ position: 'fixed', top: 'calc(56px + env(safe-area-inset-top))', right: 6, zIndex: 50, minHeight: 36, padding: '4px 10px', fontSize: 14, opacity: 0.85 }}>
          ✕ Solo
        </button>
      </>
    );
  }
  if (code) return <div className="page" style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center' }}><h2>Starting your solo game…</h2></div>;

  return (
    <div className="page" style={{ minHeight: '100dvh', display: 'grid', alignContent: 'center', gap: 16, maxWidth: 480, margin: '0 auto' }}>
      <h1 style={{ margin: 0 }}>🎮 Solo test</h1>
      <p className="muted" style={{ margin: 0 }}>Play the game alone on this phone, no host needed. For testing only.</p>
      <label style={{ display: 'grid', gap: 6 }}>
        First name
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={20} autoComplete="off" style={{ fontSize: 18 }} />
      </label>
      <label style={{ display: 'grid', gap: 6 }}>
        Start at
        <select value={startAt} onChange={(e) => setStartAt(Number(e.target.value))} style={{ fontSize: 18 }}>
          {plan.map((r, i) => <option key={r.slot.id} value={i}>{i + 1}. {r.slot.stop ?? r.def.title}</option>)}
        </select>
      </label>
      <label style={{ display: 'grid', gap: 6 }}>
        Timers
        <select value={factor} onChange={(e) => setFactor(Number(e.target.value))} style={{ fontSize: 18 }}>
          {SPEEDS.map((s) => <option key={s.factor} value={s.factor}>{s.label}</option>)}
        </select>
      </label>
      <button className="big" onClick={start} disabled={busy}>{busy ? 'Starting…' : '▶ Start solo game'}</button>
      {error && <strong style={{ color: 'var(--bad)' }}>⚠️ {error}</strong>}
    </div>
  );
}
