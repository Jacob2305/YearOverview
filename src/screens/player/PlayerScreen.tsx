// /play — the phone screen. Join with a code and first name, then follow the game.
// Refreshing or locking the phone brings you back to the same room, team and phase.
import { useEffect, useMemo, useState } from 'react';
import { ensureSignedIn, getFb, joinRoom, roomExists, useRoom, type Fb } from '../../core/room';
import { getPlan } from '../../core/plan';
import { Center, useWakeLock } from '../shared';
import { PlayerGameView } from './PlayerGameView';

interface Saved { code: string; name: string }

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
    const target = saved ?? (devName && params.get('code') ? { code: params.get('code')!.toUpperCase(), name: devName } : null);
    if (target) join(target.code, target.name, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);

  async function join(code: string, name: string, silent = false) {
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
      await joinRoom(fb, code, name);
      const s = { code, name };
      localStorage.setItem(storageKey, JSON.stringify(s));
      setSaved(s);
      setJoined(true);
    } catch (e) {
      setError(`Could not join: ${e}`);
    }
  }

  function leave() {
    localStorage.removeItem(storageKey);
    setSaved(null);
    setJoined(false);
  }

  // Room deleted or we were removed: back to the join form.
  useEffect(() => {
    if (!joined || room === undefined) return;
    if (room === null) { setError('That game has ended.'); leave(); }
    else if (uid && !room.players[uid]) { setError('You were removed from the room. You can join again.'); setJoined(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room, joined, uid]);

  const plan = useMemo(() => getPlan(room?.meta.timerFactor ?? 1), [room?.meta.timerFactor]);

  if (!uid) return <Center><h2>Connecting…</h2>{error && <p>{error}</p>}</Center>;
  if (!joined || !saved) {
    return <JoinForm initialCode={params.get('code') ?? saved?.code ?? ''} initialName={saved?.name ?? ''} error={error} onJoin={join} />;
  }
  if (!room) return <Center><h2>Loading…</h2></Center>;
  return <PlayerGameView fb={fb} code={saved.code} uid={uid} room={room} plan={plan} onLeave={leave} />;
}

function JoinForm({ initialCode, initialName, error, onJoin }: {
  initialCode: string; initialName: string; error: string; onJoin: (code: string, name: string) => void;
}) {
  const [code, setCode] = useState(initialCode.toUpperCase());
  const [name, setName] = useState(initialName);
  const [busy, setBusy] = useState(false);
  return (
    <div className="page" style={{ paddingTop: 40 }}>
      <div style={{ fontSize: 64, textAlign: 'center' }}>🚐</div>
      <h1 style={{ textAlign: 'center' }}>Join the road trip!</h1>
      <form
        className="card"
        style={{ display: 'grid', gap: 14 }}
        onSubmit={async (e) => { e.preventDefault(); setBusy(true); await onJoin(code, name); setBusy(false); }}
      >
        <label style={{ display: 'grid', gap: 4 }}>
          Room code
          <input
            value={code} maxLength={4} autoCapitalize="characters" autoComplete="off" inputMode="text"
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))}
            style={{ fontSize: 32, letterSpacing: 8, textAlign: 'center', fontWeight: 900 }}
          />
        </label>
        <label style={{ display: 'grid', gap: 4 }}>
          Your first name
          <input value={name} maxLength={20} autoComplete="given-name" onChange={(e) => setName(e.target.value)} />
        </label>
        <button type="submit" disabled={busy || code.length < 4 || !name.trim()} style={{ fontSize: 24 }}>
          {busy ? 'Joining…' : "Let's go!"}
        </button>
        {error && <div style={{ color: 'var(--bad)', fontWeight: 700 }}>⚠️ {error}</div>}
      </form>
      <p className="muted" style={{ textAlign: 'center' }}>First name only, please. No account needed.</p>
    </div>
  );
}
