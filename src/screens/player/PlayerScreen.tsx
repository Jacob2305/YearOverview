// /play — the phone screen. Join with a code and first name, then follow the game.
// Refreshing or locking the phone brings you back to the same room, team and phase.
import { useEffect, useMemo, useState } from 'react';
import {
  applyUpdates, buildBackToTrail, createRoom, deleteRoom, ensureSignedIn, getFb, isPersonal, joinAsSpectator, joinRoom, leaveRoom, membersOfTeam, roomExists,
  stopPresence, teamOf, useRoom, type Fb,
} from '../../core/room';
import { trackConfig } from '../../config/track.config';
import { getPlan } from '../../core/plan';
import { Center, useWakeLock } from '../shared';
import { PlayerGameView } from './PlayerGameView';
import { PersonalHost } from './PersonalHost';
import { SpectatorView } from './SpectatorView';
import { shareMyScreen } from '../../core/screen/share';

interface Saved { code: string; name: string; spectator?: boolean }

export function PlayerScreen() {
  const params = new URLSearchParams(window.location.search);
  // Dev only: ?dev=Name gives this tab its own fake identity (for /dev/simulate).
  const devName = import.meta.env.DEV ? params.get('dev') : null;
  const fb: Fb = useMemo(() => (devName ? getFb(`dev-${devName}`, true) : getFb()), [devName]);
  const storageKey = devName ? `cbm-player-dev-${devName}` : 'cbm-player';

  const [saved, setSaved] = useState<Saved | null>(() => {
    try { return JSON.parse(localStorage.getItem(storageKey) ?? 'null'); } catch { return null; }
  });
  const [uid, setUid] = useState<string | null>(null);
  const [joined, setJoined] = useState(false);
  const [error, setError] = useState('');
  const room = useRoom(fb.db, joined && saved ? saved.code : null);
  useWakeLock();

  useEffect(() => { ensureSignedIn(fb).then((u) => setUid(u.uid)).catch((e) => setError(String(e))); }, [fb]);

  // Auto re-join after a refresh (or straight away in dev mode).
  useEffect(() => {
    if (!uid || joined) return;
    // A dev phone always follows the code in its URL, not an old saved room.
    const devTarget = devName && params.get('code') ? { code: params.get('code')!.toUpperCase(), name: devName } : null;
    const target: Saved | null = devTarget ?? saved;
    if (target) join(target.code, target.name, true, target.spectator);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);

  async function join(code: string, name: string, silent = false, spectator = false) {
    setError('');
    code = code.trim().toUpperCase();
    name = name.trim().slice(0, 20);
    if (!code || !name) return setError('Enter the room code and your first name.');
    try {
      if (!(await roomExists(fb.db, code))) {
        localStorage.removeItem(storageKey);
        setSaved(null);
        return setError(silent ? '' : `No room called ${code}. Check the code on the big screen.`);
      }
      await (spectator ? joinAsSpectator(fb, code, name) : joinRoom(fb, code, name));
      const s: Saved = { code, name, ...(spectator ? { spectator } : {}) };
      localStorage.setItem(storageKey, JSON.stringify(s));
      setSaved(s);
      setJoined(true);
    } catch (e) {
      setError(`Could not join: ${e}`);
    }
  }

  // "Create personal room": this phone makes a room, joins it and becomes its host (PersonalHost).
  async function createPersonal(name: string) {
    setError('');
    if (!name.trim()) return setError('Type your first name first.');
    try {
      const code = await createRoom(fb, 1, true);
      await join(code, name);
    } catch (e) {
      setError(`Could not make a room: ${e}`);
    }
  }

  function leave() {
    localStorage.removeItem(storageKey);
    setSaved(null);
    setJoined(false);
  }

  // Stop playing and only watch. The rest of the team plays on without me.
  async function spectate() {
    if (!saved || !uid || !room || !confirm(trackConfig.text.spectateConfirm)) return;
    await join(saved.code, saved.name, true, true);
    // My own room and nobody else is playing: don't leave an empty minigame running.
    const team = teamOf(room, uid);
    const phase = team ? room.teamState[team]?.phase : undefined;
    if (team && room.meta.hostUid === uid && (phase === 'intro' || phase === 'playing') && membersOfTeam(room, team).length === 1) {
      await applyUpdates(fb.db, saved.code, buildBackToTrail(room, plan, team)).catch((e) => console.warn('Back to trail failed', e));
    }
  }

  // The player taps Leave: off the room for good. The maker of a personal room closes it for everyone.
  async function leaveForGood() {
    if (!saved || !uid) return leave();
    const owner = !!room && isPersonal(room) && room.meta.hostUid === uid;
    if (!confirm(owner ? trackConfig.text.leaveConfirmOwner : trackConfig.text.leaveConfirm)) return;
    const code = saved.code;
    leave(); // stop following the room first, so we don't show "You were removed"
    try {
      if (owner) { await stopPresence(fb.db, code, uid); await deleteRoom(fb.db, code); }
      else await leaveRoom(fb.db, code, uid);
    } catch (e) {
      console.warn('Leaving failed', e);
    }
  }

  // Room deleted or we were removed: back to the join form.
  useEffect(() => {
    if (!joined || room === undefined) return;
    if (room === null) { setError('That game has ended.'); leave(); }
    else if (uid && !room.players[uid] && !room.spectators[uid]) {
      setError('You were removed by the host. You can join again with the code.');
      setJoined(false);
      if (saved) stopPresence(fb.db, saved.code, uid);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room, joined, uid]);

  // The host fixed our name: remember it, so a re-join keeps the new name.
  const roomName = uid ? room?.players[uid]?.name : undefined;
  useEffect(() => {
    if (!saved || !roomName || roomName === saved.name) return;
    const s = { ...saved, name: roomName };
    localStorage.setItem(storageKey, JSON.stringify(s));
    setSaved(s);
  }, [roomName, saved, storageKey]);

  // Somebody is watching this phone: send what is on it (only then).
  const playing = !!uid && joined && !!room?.players[uid];
  const watchers = playing ? Object.values(room.spectators).filter((s) => s.connected && s.watching === uid).map((s) => s.name) : [];
  const watched = watchers.length > 0;
  const myTeam = playing ? teamOf(room, uid) : null;
  const inMinigame = !!room && room.state.phase === 'game' && !!myTeam && room.teamState[myTeam]?.phase === 'playing';
  const code = saved?.code;
  useEffect(() => {
    if (!watched || !uid || !code) return;
    return shareMyScreen(fb.db, code, uid);
  }, [watched, uid, code, fb.db]);

  const plan = useMemo(() => getPlan(room?.meta.timerFactor ?? 1), [room?.meta.timerFactor]);

  if (!uid) return <Center><h2>Connecting…</h2>{error && <p>{error}</p>}</Center>;
  if (!joined || !saved) {
    return <JoinForm initialCode={params.get('code') ?? saved?.code ?? ''} initialName={saved?.name ?? ''} error={error} onJoin={join} onCreate={createPersonal} />;
  }
  if (!room) return <Center><h2>Loading…</h2></Center>;
  return (
    <>
      {room.spectators[uid] && !room.players[uid]
        ? <SpectatorView fb={fb} code={saved.code} uid={uid} room={room} plan={plan} onPlay={() => join(saved.code, saved.name, true)} onLeave={leaveForGood} />
        : <PlayerGameView fb={fb} code={saved.code} uid={uid} room={room} plan={plan} onLeave={leaveForGood} onSpectate={spectate} />}
      {/* So nobody is watched without knowing it. Never in the way of a tap. */}
      {watched && (
        <div className={`watched-by${inMinigame ? ' in-bar' : ''}`} data-not-shared>
          {inMinigame ? '👀' : trackConfig.text.watchedBy} {watchers.join(', ')}
        </div>
      )}
      {/* My own personal room: this phone is the host. */}
      {isPersonal(room) && room.meta.hostUid === uid && <PersonalHost fb={fb} code={saved.code} uid={uid} room={room} plan={plan} />}
    </>
  );
}

function JoinForm({ initialCode, initialName, error, onJoin, onCreate }: {
  initialCode: string; initialName: string; error: string;
  onJoin: (code: string, name: string, silent?: boolean, spectator?: boolean) => Promise<void>; onCreate: (name: string) => Promise<void>;
}) {
  const [code, setCode] = useState(initialCode.toUpperCase());
  const [name, setName] = useState(initialName);
  const [busy, setBusy] = useState(false);
  return (
    <div className="page" style={{ minHeight: '100dvh', display: 'grid', alignContent: 'center', gap: 16 }}>
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 64, lineHeight: 1.1 }} aria-hidden>🚐</div>
        <h1 style={{ margin: '8px 0 0' }}>Join the road trip!</h1>
      </div>
      <form
        className="card"
        style={{ display: 'grid', gap: 16 }}
        onSubmit={async (e) => { e.preventDefault(); setBusy(true); await onJoin(code, name); setBusy(false); }}
      >
        <label style={{ display: 'grid', gap: 6, fontWeight: 800 }}>
          Room code
          <input
            value={code} maxLength={4} autoCapitalize="characters" autoComplete="off" inputMode="text"
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))}
            placeholder="ABCD"
            style={{ width: '100%', fontSize: 36, letterSpacing: 10, textAlign: 'center', fontWeight: 900, textTransform: 'uppercase' }}
          />
        </label>
        <label style={{ display: 'grid', gap: 6, fontWeight: 800 }}>
          Your first name
          <input value={name} maxLength={20} autoComplete="given-name" onChange={(e) => setName(e.target.value)} style={{ width: '100%', fontSize: 22 }} />
        </label>
        <button type="submit" className="big" disabled={busy || code.length < 4 || !name.trim()}>
          {busy ? 'Joining…' : "Let's go!"}
        </button>
        <button
          type="button" className="secondary" disabled={busy || code.length < 4 || !name.trim()} style={{ minHeight: 48 }}
          onClick={async () => { setBusy(true); await onJoin(code, name, false, true); setBusy(false); }}
        >
          {trackConfig.text.spectateJoin}
        </button>
        {error && <div style={{ color: 'var(--bad)', fontWeight: 700 }}>⚠️ {error}</div>}
      </form>
      <div className="card" style={{ display: 'grid', gap: 8, textAlign: 'center' }}>
        <strong style={{ fontSize: 18 }}>No room code? Play without a host!</strong>
        <span className="muted" style={{ fontSize: 16 }}>{trackConfig.text.personalCreateNote}</span>
        <button className="secondary big" disabled={busy || !name.trim()} onClick={async () => { setBusy(true); await onCreate(name); setBusy(false); }}>
          {busy ? 'Making your room…' : trackConfig.text.personalCreate}
        </button>
        {!name.trim() && <span className="muted" style={{ fontSize: 16 }}>Type your first name above first.</span>}
      </div>
      <p className="muted" style={{ textAlign: 'center', margin: 0 }}>First name only, please. No account needed.</p>
    </div>
  );
}
