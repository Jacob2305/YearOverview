// /dev/solo: play the whole game by yourself. One button creates a room,
// joins you as the only player (the phone on the right), puts you on a team
// of one and starts. Needs `npm run emulators` running in another terminal.
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { teamsConfig } from '../../config/teams.config';
import { getPlan } from '../../core/plan';
import {
  applyUpdates, buildShuffleTeams, buildStartGame, createRoom, ensureSignedIn, getFb,
  playersList, teamIds, useRoom,
} from '../../core/room';
import { HostScreen } from '../host/HostScreen';

const STORAGE_KEY = 'cbm-dev-solo-room';
const PHONE_NAME = 'You';
const SPEEDS = [
  { factor: 1, label: 'Real timers' },
  { factor: 0.5, label: 'Half time' },
  { factor: 0.15, label: 'Super fast (×0.15)' },
];

export function DevSolo() {
  const fb = getFb();
  const [code, setCode] = useState<string | null>(null);
  const [factor, setFactor] = useState(1);
  const [startAt, setStartAt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const room = useRoom(fb.db, code);
  const plan = useMemo(() => getPlan(factor), [factor]);
  const [started, setStarted] = useState(false);

  async function startSolo() {
    setBusy(true);
    setError('');
    try {
      await ensureSignedIn(fb);
      const c = await createRoom(fb, factor);
      localStorage.setItem(STORAGE_KEY, c); // HostScreen picks the room up from here
      localStorage.removeItem(`cbm-player-dev-${PHONE_NAME}`); // the phone must not rejoin an old room
      setStarted(false);
      setCode(c);
    } catch (e) {
      setError(`Could not create a room. Is the emulator running (npm run emulators)? ${e}`);
    }
    setBusy(false);
  }

  // Once your phone has joined: make a team of one, then start the chosen round.
  useEffect(() => {
    if (!code || !room || started || room.state.phase !== 'lobby') return;
    if (playersList(room).length === 0) return; // phone still joining
    if (teamIds(room).length === 0) {
      applyUpdates(fb.db, code, buildShuffleTeams(room, {
        targetSize: teamsConfig.targetTeamSize, minSize: 1, styles: teamsConfig.teams,
      }));
      return;
    }
    setStarted(true);
    applyUpdates(fb.db, code, buildStartGame(room, plan, startAt));
  }, [code, room, started, plan, startAt, fb.db]);

  return (
    <div>
      <div className="row" style={{ padding: 12, gap: 12, background: 'var(--card)', borderBottom: '3px solid var(--ink)' }}>
        <Link to="/dev">← Dev</Link>
        <strong>🎮 Solo test</strong>
        <label className="row">
          Timers
          <select value={factor} onChange={(e) => setFactor(Number(e.target.value))} disabled={busy}>
            {SPEEDS.map((s) => <option key={s.factor} value={s.factor}>{s.label}</option>)}
          </select>
        </label>
        <label className="row">
          Start at
          <select value={startAt} onChange={(e) => setStartAt(Number(e.target.value))} disabled={busy}>
            {plan.map((r, i) => <option key={r.slot.id} value={i}>{i + 1}. {r.def.title}</option>)}
          </select>
        </label>
        <button onClick={startSolo} disabled={busy}>{code ? '↻ New solo game' : '▶ Start solo test'}</button>
        <span className="muted">Needs <code>npm run emulators</code>.</span>
        {error && <strong style={{ color: 'var(--bad)' }}>⚠️ {error}</strong>}
      </div>

      {!code && (
        <div className="page" style={{ maxWidth: 640 }}>
          <p>Press <strong>Start solo test</strong> to play the real game on your own: the big screen on the left, your phone on the right. You hold the phone every round and you are the team leader 👑.</p>
          <p className="muted">On the trail, tap the next stop and “Start” it; then tap “Start!” (you are the leader, and everyone else is ready) to begin the round and “Back to the map” after it. The host buttons (Start now, Move on, Skip, Pause, Replay) work too. Pick “Start at” to jump straight to one round.</p>
        </div>
      )}

      {code && (
        <div style={{ display: 'flex', alignItems: 'flex-start' }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <HostScreen key={code} timerFactor={factor} storageKey={STORAGE_KEY} />
          </div>
          <div style={{ padding: 12, borderLeft: '3px solid var(--ink)' }}>
            <div className="muted">📱 Your phone</div>
            <iframe
              key={code}
              title="your phone"
              src={`/play?code=${code}&dev=${PHONE_NAME}`}
              style={{ width: 375, height: 720, border: '6px solid var(--ink)', borderRadius: 28, background: 'var(--bg)' }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
