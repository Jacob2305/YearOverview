// The real RoundNet: lets the phones of a team talk to each other during an
// `everyonePlays` round, over Firebase. Rounds only see the RoundNet
// interface (rounds/types.ts), never Firebase.
//
// Data lives OUTSIDE rooms/{code}, because every phone listens to the whole
// room and fast position updates would flood everyone:
//   net/{code}/{roundId}-{attempt}/{teamId}/states/{uid}   latest state of a player
//   net/{code}/{roundId}-{attempt}/{teamId}/shared/{key}   setOnce (first wins) / updateShared (transaction)
// A host "Replay round" bumps the attempt, so it starts clean.
import {
  onDisconnect, onValue, ref, runTransaction, set, type Database,
} from 'firebase/database';
import type { NetPlayer, NetTeam, RoundNet } from '../../rounds/types';
import { serverNow, watchServerOffset } from '../timer';
import { activeTeamIds, actingLeader, membersOfTeam, timeLeftMs } from './logic';
import type { Room } from './types';

const SAFE_KEY = /^[A-Za-z0-9_-]{1,64}$/;

function checkKey(kind: string, key: string) {
  if (!SAFE_KEY.test(key)) throw new Error(`RoundNet: bad ${kind} "${key}" (use letters, digits, - and _ only, max 64)`);
}

/** Where a round attempt's data lives. */
export function netSlotPath(code: string, roundId: string, attempt: number) {
  return `net/${code}/${roundId}-${attempt}`;
}

export interface FirebaseRoundNet extends RoundNet {
  /** Stop every listener this net started (call when the round ends). */
  dispose(): void;
}

export function createRoundNet(opts: {
  db: Database;
  code: string;
  uid: string;
  teamId: string;
  roundId: string;
  attempt: number;
  getRoom: () => Room; // the latest room, so teammates/teams/isReporter stay live
}): FirebaseRoundNet {
  const { db, code, uid, teamId } = opts;
  checkKey('team id', teamId);
  watchServerOffset(db);
  const slot = netSlotPath(code, opts.roundId, opts.attempt);
  const myStateRef = ref(db, `${slot}/${teamId}/states/${uid}`);
  const listeners = new Set<() => void>();

  // sendState: never queue up old states on a slow connection. While one
  // write is on its way, only the newest waiting state is kept.
  let inFlight = false;
  let waiting: { state: unknown } | null = null;
  let removeOnDisconnect = false;
  const flush = () => {
    if (inFlight || !waiting) return;
    const { state } = waiting;
    waiting = null;
    inFlight = true;
    if (!removeOnDisconnect) {
      // If this phone drops off, its state disappears, so teammates can tell.
      removeOnDisconnect = true;
      onDisconnect(myStateRef).remove().catch(() => { removeOnDisconnect = false; });
    }
    set(myStateRef, state ?? null)
      .catch((e) => console.warn('RoundNet sendState', e))
      .finally(() => { inFlight = false; flush(); });
  };

  const listen = (path: string, cb: (v: Record<string, unknown>) => void) => {
    const stop = onValue(ref(db, path), (snap) => cb(snap.val() ?? {}), (e) => console.warn('RoundNet listen', e));
    listeners.add(stop);
    return () => { stop(); listeners.delete(stop); };
  };

  // Never let the play clock run backwards (e.g. a small server-clock correction).
  let lastElapsed = 0;

  const sharedRef = (key: string) => {
    checkKey('key', key);
    return ref(db, `${slot}/${teamId}/shared/${key}`);
  };

  const toPlayer = (p: { id: string; name: string; connected: boolean }): NetPlayer => ({ id: p.id, name: p.name, connected: p.connected });

  return {
    me: { id: uid, name: opts.getRoom().players[uid]?.name ?? '?', teamId },
    get teammates() { return membersOfTeam(opts.getRoom(), teamId).map(toPlayer); },
    get teams(): NetTeam[] {
      const room = opts.getRoom();
      return activeTeamIds(room).map((t) => ({
        id: t, name: room.teams[t].name, color: room.teams[t].color, symbol: room.teams[t].symbol,
        members: membersOfTeam(room, t).map(toPlayer),
      }));
    },
    get leaderId() { return actingLeader(opts.getRoom(), teamId); },
    get isReporter() { return opts.getRoom().holders[teamId] === uid; },
    serverNow: () => serverNow(db),
    // Play time = durationMs - time left, from this TEAM's timer (teams play
    // at their own pace). "+30 s" adds to both durationMs and endsAt, and
    // resume moves endsAt, so this never jumps; it stands still while
    // paused. Only meaningful during the playing phase.
    roundElapsedMs() {
      const s = opts.getRoom().teamState[teamId];
      if (!s) return lastElapsed;
      const elapsed = Math.min(s.durationMs, Math.max(0, s.durationMs - timeLeftMs(s, serverNow(db))));
      lastElapsed = Math.max(lastElapsed, elapsed);
      return lastElapsed;
    },
    sendState(state) {
      waiting = { state };
      flush();
    },
    onStates(team, cb) {
      checkKey('team id', team);
      return listen(`${slot}/${team}/states`, cb);
    },
    async setOnce(key, value) {
      const at = sharedRef(key);
      if (value === undefined || value === null) throw new Error('RoundNet setOnce: value must not be empty');
      try {
        // A transaction that gives up if a value is already there = first wins.
        const r = await runTransaction(at, (cur) => (cur === null ? value : undefined));
        return r.committed;
      } catch (e) {
        // Someone else got there first between our read and write.
        console.warn('RoundNet setOnce', e);
        return false;
      }
    },
    async updateShared<T>(key: string, fn: (current: T | null) => T | undefined) {
      const at = sharedRef(key);
      // Firebase may call fn several times: first with its cached guess
      // (often null), then again with the real value if someone else wrote.
      // Catch: if fn cancels on that first guess, Firebase gives up without
      // asking the server. So if it cancelled having seen only null, listen to
      // the key (which loads the real value into the cache) and try once more.
      const run = async () => {
        let sawValue = false;
        const r = await runTransaction(at, (cur) => {
          if (cur !== null) sawValue = true;
          return fn(cur as T | null);
        });
        return { r, sawValue };
      };
      let { r, sawValue } = await run();
      if (!r.committed && !sawValue) {
        let stop = () => {};
        await new Promise<void>((resolve) => { stop = onValue(at, () => resolve(), () => resolve()); });
        try { ({ r } = await run()); } finally { stop(); }
      }
      return { ok: r.committed, value: r.snapshot.val() as T };
    },
    onShared(team, cb) {
      checkKey('team id', team);
      return listen(`${slot}/${team}/shared`, cb);
    },
    dispose() {
      listeners.forEach((stop) => stop());
      listeners.clear();
      waiting = null;
      if (removeOnDisconnect) {
        removeOnDisconnect = false;
        onDisconnect(myStateRef).cancel().catch(() => {});
      }
    },
  };
}
