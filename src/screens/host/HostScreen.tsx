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
        <div style={{ fontSize: 80 }}>🚐🗺️</div>
        <h1 style={{ fontSize: 48 }}>CBM Youth 2026: Year in Review</h1>
        <button style={{ fontSize: 28, padding: '16px 40px' }} onClick={newRoom}>Create a room</button>
        {room && !isHost && <p>This browser is not the host of room {code}.</p>}
        {error && <p style={{ color: 'var(--bad)' }}>{error}</p>}
      </Center>
    );
  }

  return (
    <div style={{ minHeight: '100%', padding: 20 }}>
      <HostTopBar code={code!} room={room} onDelete={removeRoom} />
      {room.state.phase === 'lobby' && <HostLobby fb={fb} code={code!} room={room} plan={plan} />}
      {['intro', 'playing', 'results'].includes(room.state.phase) && <HostGame fb={fb} code={code!} room={room} plan={plan} />}
      {['final', 'end'].includes(room.state.phase) && <HostFinal fb={fb} code={code!} room={room} plan={plan} />}
    </div>
  );
}

function HostTopBar({ code, room, onDelete }: { code: string; room: Room; onDelete: () => void }) {
  const players = Object.values(room.players);
  const online = players.filter((p) => p.connected !== false).length;
  return (
    <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
      <span className="row" style={{ gap: 16 }}>
        <strong style={{ fontSize: 22 }}>Room <span style={{ letterSpacing: 4 }}>{code}</span></strong>
        <span className="muted">👥 {online}/{players.length} online</span>
        {room.meta.timerFactor !== 1 && <span className="muted">⚡ fast timers ×{room.meta.timerFactor}</span>}
      </span>
      <button className="danger" onClick={onDelete}>🗑 Delete room</button>
    </div>
  );
}
