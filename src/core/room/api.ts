// Everything that reads or writes the database lives here.
import { signInAnonymously, type User } from 'firebase/auth';
import {
  get, onDisconnect, onValue, ref, remove, runTransaction, serverTimestamp, set, update, type Database,
} from 'firebase/database';
import { useEffect, useState } from 'react';
import type { Fb } from './firebase';
import { normalizeRoom, type Room, type RoomState, type SavedStats, type Submission } from './types';
import type { RoundResult } from '../../rounds/types';
import { buildResetToLobby, type Updates } from './logic';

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

/** Make a room; the signed-in user is its host. `personal` = a player's own room from /play (see buildStartPersonalRoom). */
export async function createRoom(fb: Fb, timerFactor = 1, personal = false): Promise<string> {
  const user = await ensureSignedIn(fb);
  for (let tries = 0; tries < 20; tries++) {
    const code = Array.from({ length: 4 }, () => CODE_LETTERS[Math.floor(Math.random() * CODE_LETTERS.length)]).join('');
    if (await roomExists(fb.db, code)) continue;
    const state: RoomState = { phase: 'lobby', autoAdvance: true };
    await set(roomRef(fb.db, code), {
      meta: { hostUid: user.uid, createdAt: serverTimestamp(), seed: Math.random().toString(36).slice(2, 10), timerFactor, ...(personal ? { personal: true } : {}) },
      state,
    });
    return code;
  }
  throw new Error('Could not find a free room code');
}

export async function deleteRoom(db: Database, code: string) {
  // Multiplayer round data lives outside the room (see roundNet.ts).
  await remove(ref(db, `net/${code}`)).catch((e) => console.warn('net cleanup', e));
  await remove(roomRef(db, code));
}

/** Host: back to the lobby (keeps players and teams), and wipe the multiplayer round data. */
export async function resetRoomToLobby(db: Database, code: string) {
  await remove(ref(db, `net/${code}`)).catch((e) => console.warn('net cleanup', e));
  await update(roomRef(db, code), buildResetToLobby());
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
  // Playing now, so not watching any more.
  await remove(roomRef(fb.db, code, `spectators/${user.uid}`)).catch(() => {});
  await keepPresence(fb.db, code, user.uid, 'players');
  return user.uid;
}

/**
 * Join (or re-join) as a spectator, or stop playing and only watch: one update
 * swaps the entries, so the room never sees them as both or as neither.
 */
export async function joinAsSpectator(fb: Fb, code: string, name: string): Promise<string> {
  const user = await ensureSignedIn(fb);
  await stopPresence(fb.db, code, user.uid);
  await update(roomRef(fb.db, code), {
    [`spectators/${user.uid}`]: { name, joinedAt: serverTimestamp(), connected: true },
    [`players/${user.uid}`]: null, [`go/${user.uid}`]: null, [`ready/${user.uid}`]: null,
  });
  await keepPresence(fb.db, code, user.uid, 'spectators');
  return user.uid;
}

/** Spectator: whose screen I'm looking at (that player's phone then sends it). */
export async function setWatching(db: Database, code: string, uid: string, target: string | null) {
  await set(roomRef(db, code, `spectators/${uid}/watching`), target);
}

const presenceWatchers = new Map<string, () => void>();

/** Marks the player connected whenever their phone (re)connects, and offline when it drops. */
async function keepPresence(db: Database, code: string, uid: string, list: 'players' | 'spectators') {
  await stopPresence(db, code, uid);
  const key = `${code}/${uid}`;
  const connRef = ref(db, '.info/connected');
  const stop = onValue(connRef, async (snap) => {
    if (snap.val() !== true) return;
    const c = roomRef(db, code, `${list}/${uid}/connected`);
    await onDisconnect(c).set(false);
    // Only mark connected if the room/player still exists (host may have removed us).
    if ((await get(roomRef(db, code, `${list}/${uid}/name`))).exists()) await set(c, true);
  });
  presenceWatchers.set(key, stop);
}

export async function submitRound(db: Database, code: string, roundId: string, teamId: string, sub: Submission) {
  await set(roomRef(db, code, `subs/${roundId}/${teamId}`), sub);
}

/** Holder: save a round result as the team's latest, and as best if it is at least as good. */
export async function saveRoundStats(db: Database, code: string, roundId: string, teamId: string, result: RoundResult) {
  // Firebase does not accept undefined, so only copy what is set.
  const clean: RoundResult = { score: result.score };
  if (result.detail) clean.detail = result.detail.slice(0, 100);
  if (result.stats && Object.keys(result.stats).length) clean.stats = result.stats;
  if (result.awards?.length) clean.awards = result.awards.slice(0, 6).map((a) => a.slice(0, 60));
  await runTransaction(roomRef(db, code, `stats/${roundId}/${teamId}`), (cur: SavedStats | null) => ({
    latest: clean,
    best: cur?.best && cur.best.score > clean.score ? cur.best : clean,
  }));
}

export async function requestPass(db: Database, code: string, teamId: string, uid: string) {
  await set(roomRef(db, code, `passReq/${teamId}`), { from: uid, at: serverTimestamp() });
}

/** Player, in the lobby: join a team (`want` = its id) or make a new one ('new'). The host engine applies it. */
export async function requestTeam(db: Database, code: string, uid: string, want: string) {
  await set(roomRef(db, code, `teamReq/${uid}`), { want, at: serverTimestamp() });
}

/** Player: "my phone has downloaded this round" (shown on the host screen). */
export async function setReady(db: Database, code: string, uid: string, roundId: string) {
  await set(roomRef(db, code, `ready/${uid}`), roundId);
}

/**
 * Player: "Start" (trail, leader only), "I'm ready" (intro) or "Continue"
 * (results). `key` is the team's step (stepKey in logic.ts); the host engine
 * moves the team on once the acting leader (trail) or every connected
 * teammate (intro, results) has tapped the same step.
 */
export async function setGo(db: Database, code: string, uid: string, key: string) {
  await set(roomRef(db, code, `go/${uid}`), key);
}

/** Player: stop the online/offline marker (e.g. after the host removed us). */
export async function stopPresence(db: Database, code: string, uid: string) {
  const key = `${code}/${uid}`;
  presenceWatchers.get(key)?.();
  presenceWatchers.delete(key);
  await Promise.all(['players', 'spectators'].map((list) =>
    onDisconnect(roomRef(db, code, `${list}/${uid}/connected`)).cancel().catch(() => {})));
}

/** Player: leave the room for good (their entry and taps go; the host engine treats them as gone). */
export async function leaveRoom(db: Database, code: string, uid: string) {
  await stopPresence(db, code, uid); // so the phone doesn't write "offline" back after leaving
  await Promise.all([
    remove(roomRef(db, code, `go/${uid}`)).catch(() => {}),
    remove(roomRef(db, code, `ready/${uid}`)).catch(() => {}),
  ]);
  await remove(roomRef(db, code, `spectators/${uid}`)).catch(() => {});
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
