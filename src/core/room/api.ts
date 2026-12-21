// Everything that reads or writes the database lives here.
import { signInAnonymously, type User } from 'firebase/auth';
import {
  get, onDisconnect, onValue, ref, remove, serverTimestamp, set, update, type Database,
} from 'firebase/database';
import { useEffect, useState } from 'react';
import type { Fb } from './firebase';
import { normalizeRoom, type Room, type RoomState, type Submission } from './types';
import type { Updates } from './logic';

const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ'; // no I, L, O (look like 1 and 0)

const signIns = new WeakMap<Fb, Promise<User>>();

/** Sign in anonymously once per connection (safe to call many times). */
export function ensureSignedIn(fb: Fb): Promise<User> {
  let p = signIns.get(fb);
  if (!p) {
    p = fb.auth.authStateReady().then(async () => fb.auth.currentUser ?? (await signInAnonymously(fb.auth)).user);
    p.catch(() => signIns.delete(fb));
    signIns.set(fb, p);
  }
  return p;
}

const roomRef = (db: Database, code: string, path = '') => ref(db, `rooms/${code}${path ? '/' + path : ''}`);

export async function roomExists(db: Database, code: string): Promise<boolean> {
  return (await get(roomRef(db, code, 'meta'))).exists();
}

export async function createRoom(fb: Fb, timerFactor = 1): Promise<string> {
  const user = await ensureSignedIn(fb);
  for (let tries = 0; tries < 20; tries++) {
    const code = Array.from({ length: 4 }, () => CODE_LETTERS[Math.floor(Math.random() * CODE_LETTERS.length)]).join('');
    if (await roomExists(fb.db, code)) continue;
    const state: RoomState = {
      phase: 'lobby', roundIndex: 0, roundId: null, attempt: 0, endsAt: null,
      pausedLeftMs: null, durationMs: 0, skipped: false, autoAdvance: true,
    };
    await set(roomRef(fb.db, code), {
      meta: { hostUid: user.uid, createdAt: serverTimestamp(), seed: Math.random().toString(36).slice(2, 10), timerFactor },
      state,
    });
    return code;
  }
  throw new Error('Could not find a free room code');
}

export async function deleteRoom(db: Database, code: string) {
  await remove(roomRef(db, code));
}

/** Host: apply a multi-path update built by logic.ts. */
export async function applyUpdates(db: Database, code: string, updates: Updates | null) {
  if (updates && Object.keys(updates).length) await update(roomRef(db, code), updates);
}

/** Player: join (or re-join) a room. Keeps their entry marked connected while online. */
export async function joinRoom(fb: Fb, code: string, name: string): Promise<string> {
  const user = await ensureSignedIn(fb);
  const meRef = roomRef(fb.db, code, `players/${user.uid}`);
  const existing = await get(meRef);
  if (existing.exists()) {
    await update(meRef, { name, connected: true });
  } else {
    await set(meRef, { name, joinedAt: serverTimestamp(), connected: true });
  }
  keepPresence(fb.db, code, user.uid);
  return user.uid;
}

const presenceWatchers = new Map<string, () => void>();

/** Marks the player connected whenever their phone (re)connects, and offline when it drops. */
function keepPresence(db: Database, code: string, uid: string) {
  const key = `${code}/${uid}`;
  presenceWatchers.get(key)?.();
  const connRef = ref(db, '.info/connected');
  const stop = onValue(connRef, async (snap) => {
    if (snap.val() !== true) return;
    const c = roomRef(db, code, `players/${uid}/connected`);
    await onDisconnect(c).set(false);
    // Only mark connected if the room/player still exists (host may have removed us).
    if ((await get(roomRef(db, code, `players/${uid}/name`))).exists()) await set(c, true);
  });
  presenceWatchers.set(key, stop);
}

export async function submitRound(db: Database, code: string, roundId: string, teamId: string, sub: Submission) {
  await set(roomRef(db, code, `subs/${roundId}/${teamId}`), sub);
}

export async function requestPass(db: Database, code: string, teamId: string, uid: string) {
  await set(roomRef(db, code, `passReq/${teamId}`), { from: uid, at: serverTimestamp() });
}

export async function submitFinal(db: Database, code: string, teamId: string, uid: string) {
  await set(roomRef(db, code, `final/${teamId}`), { by: uid, at: serverTimestamp() });
}

export async function leaveRoom(db: Database, code: string, uid: string) {
  await remove(roomRef(db, code, `players/${uid}`));
}

/** Live room data. `undefined` while loading, `null` if the room does not exist. */
export function useRoom(db: Database, code: string | null): Room | null | undefined {
  // Remember which code the value belongs to, so a stale value is never
  // returned for a new code (that would look like "room deleted").
  const [value, setValue] = useState<{ code: string | null; room: Room | null | undefined }>({ code: null, room: null });
  useEffect(() => {
    if (!code) { setValue({ code: null, room: null }); return; }
    return onValue(
      roomRef(db, code),
      (snap) => setValue({ code, room: normalizeRoom(snap.val()) }),
      () => setValue({ code, room: null }),
    );
  }, [db, code]);
  if (!code) return null;
  return value.code === code ? value.room : undefined;
}
