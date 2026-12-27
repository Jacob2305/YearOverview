// /host — runs on the TV/laptop. Creates the room and drives the game.
import { useEffect, useMemo, useState } from 'react';
import {
  createRoom, deleteRoom, ensureSignedIn, getFb, useRoom, type Room,
} from '../../core/room';
import { useHostEngine } from '../../core/room/useHostEngine';
import { getPlan } from '../../core/plan';
import { Center } from '../shared';
import { HostLobby } from './HostLobby';
import { HostGame } from './HostGame';
import { HostFinal } from './HostFinal';

export function HostScreen({ timerFactor = 1, storageKey = 'cbm-host-room', onCode }: {
  timerFactor?: number;
  storageKey?: string;
  onCode?: (code: string | null) => void;
}) {
  const fb = getFb();
  const [uid, setUid] = useState<string | null>(null);
  const [code, setCode] = useState<string | null>(() => localStorage.getItem(storageKey));
  const [error, setError] = useState('');
  const room = useRoom(fb.db, uid ? code : null);

  useEffect(() => { ensureSignedIn(fb).then((u) => setUid(u.uid)).catch((e) => setError(String(e))); }, [fb]);
  useEffect(() => { onCode?.(room ? code : null); }, [code, room, onCode]);

  // Room was deleted or never existed: forget it.
  useEffect(() => {
    if (uid && code && room === null) { localStorage.removeItem(storageKey); setCode(null); }
  }, [uid, code, room, storageKey]);

  const plan = useMemo(() => getPlan(room?.meta.timerFactor ?? 1), [room?.meta.timerFactor]);
  const isHost = !!room && room.meta.hostUid === uid;
  useHostEngine(fb.db, isHost ? code : null, room, plan);

  async function newRoom() {
    setError('');
    try {
      const c = await createRoom(fb, timerFactor);
      localStorage.setItem(storageKey, c);
      setCode(c);
    } catch (e) {
      setError(`Could not create a room. Is Firebase (or the emulator) running? ${e}`);
    }
  }

  async function removeRoom() {
    if (!code || !confirm(`Delete room ${code}? Everyone will be disconnected and all scores erased.`)) return;
    await deleteRoom(fb.db, code);
    localStorage.removeItem(storageKey);
    setCode(null);
  }

  if (!uid || (code && room === undefined)) return <Center><h2>Connecting…</h2>{error && <p>{error}</p>}</Center>;

  if (!room || !isHost) {
    return (
      <Center>
        <div style={{ fontSize: 96, lineHeight: 1 }} aria-hidden>🚐🗺️</div>
        <h1 style={{ fontSize: 56, margin: 0 }}>CBM Youth 2026: Year in Review</h1>
        <p className="muted" style={{ margin: 0, fontSize: 22 }}>Open this on the big screen. Phones join with a code.</p>
        <button style={{ fontSize: 30, padding: '18px 44px' }} onClick={newRoom}>📺 Create a room</button>
        {room && !isHost && <p>This browser is not the host of room {code}.</p>}
        {error && <p style={{ color: 'var(--bad)' }}>{error}</p>}
      </Center>
    );
  }

  return (
    <div style={{ minHeight: '100%', padding: '16px 24px 24px', maxWidth: 2200, margin: '0 auto' }}>
      <HostTopBar code={code!} room={room} onDelete={removeRoom} />
      {room.state.phase === 'lobby' && <HostLobby fb={fb} code={code!} room={room} plan={plan} />}
      {room.state.phase === 'game' && <HostGame fb={fb} code={code!} room={room} plan={plan} />}
      {room.state.phase === 'end' && <HostFinal fb={fb} code={code!} room={room} plan={plan} />}
    </div>
  );
}

function HostTopBar({ code, room, onDelete }: { code: string; room: Room; onDelete: () => void }) {
  const players = Object.values(room.players);
  const online = players.filter((p) => p.connected !== false).length;
  return (
    <div className="row" style={{ justifyContent: 'space-between', marginBottom: 16 }}>
      <span className="row" style={{ gap: 16 }}>
        {/* After the lobby, latecomers can still join from this bar. */}
        {room.state.phase === 'lobby'
          ? <strong style={{ fontSize: 22 }}>Room <span style={{ letterSpacing: 4 }}>{code}</span></strong>
          : (
            <span className="card" style={{ padding: '6px 16px', boxShadow: '0 3px 0 var(--ink)', fontSize: 22, fontWeight: 800 }}>
              📱 {window.location.host}/play · <span style={{ fontSize: 30, fontWeight: 900, letterSpacing: 4, color: 'var(--grape)' }}>{code}</span>
            </span>
          )}
        <span className="muted" style={{ fontSize: 20 }}>👥 {online}/{players.length} online</span>
        {room.meta.timerFactor !== 1 && <span className="muted">⚡ fast timers ×{room.meta.timerFactor}</span>}
      </span>
      <button className="danger small" onClick={onDelete}>🗑 Delete room</button>
    </div>
  );
}
