// Runs against the Firebase emulator: `npm run test:rules`.
// Checks the database rules and a full room flow using the real logic.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInAnonymously } from 'firebase/auth';
import { connectDatabaseEmulator, get, getDatabase, ref, set, update, type Database } from 'firebase/database';
import { getPlan } from '../plan';
import {
  buildNextPhase, buildPass, buildShuffleTeams, buildSkipRound, normalizeRoom, teamOf, type Room,
} from '.';

const config = { apiKey: 'demo-key', projectId: 'demo-cbm-youth', databaseURL: 'http://127.0.0.1:9000?ns=demo-cbm-youth-default-rtdb' };
const apps: FirebaseApp[] = [];

async function client(name: string) {
  const app = initializeApp(config, name + Math.random());
  apps.push(app);
  const auth = getAuth(app);
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  const db = getDatabase(app);
  connectDatabaseEmulator(db, '127.0.0.1', 9000);
  const { user } = await signInAnonymously(auth);
  return { db, uid: user.uid };
}

const CODE = 'TEST' + Math.floor(Math.random() * 1000);
const plan = getPlan(0.01);
let host: { db: Database; uid: string };
let players: { db: Database; uid: string }[];

async function read(): Promise<Room> {
  return normalizeRoom((await get(ref(host.db, `rooms/${CODE}`))).val())!;
}
async function hostApply(u: Record<string, unknown> | null) {
  if (u) await update(ref(host.db, `rooms/${CODE}`), u);
}
const denied = (p: Promise<unknown>) => expect(p).rejects.toThrow(/permission|PERMISSION/i);

beforeAll(async () => {
  host = await client('host');
  players = await Promise.all(['a', 'b', 'c', 'd', 'e'].map(client));
  await set(ref(host.db, `rooms/${CODE}`), {
    meta: { hostUid: host.uid, createdAt: Date.now(), seed: 'x', timerFactor: 0.01 },
    state: { phase: 'lobby', roundIndex: 0, roundId: null, attempt: 0, endsAt: null, pausedLeftMs: null, durationMs: 0, skipped: false, autoAdvance: true },
  });
});

afterAll(async () => {
  await Promise.all(apps.map((a) => deleteApp(a)));
});

describe('database rules', () => {
  it('players can join with their own entry only', async () => {
    for (const [i, p] of players.entries()) {
      await set(ref(p.db, `rooms/${CODE}/players/${p.uid}`), { name: `P${i}`, joinedAt: i, connected: true });
    }
    await denied(set(ref(players[0].db, `rooms/${CODE}/players/${players[1].uid}/name`), 'Hacked'));
    await denied(set(ref(players[0].db, `rooms/${CODE}/players/${players[0].uid}`), { name: 'x'.repeat(30), joinedAt: 1, connected: true }));
    await denied(set(ref(players[0].db, `rooms/${CODE}/players/${players[0].uid}/isAdmin`), true));
  });

  it('cannot join a room that does not exist', async () => {
    await denied(set(ref(players[0].db, `rooms/NOPE/players/${players[0].uid}`), { name: 'A', joinedAt: 1, connected: true }));
  });

  it('only the host can change phases, teams and scores', async () => {
    const p = players[0];
    await denied(set(ref(p.db, `rooms/${CODE}/state/phase`), 'end'));
    await denied(set(ref(p.db, `rooms/${CODE}/assign/${p.uid}`), 't1'));
    await denied(set(ref(p.db, `rooms/${CODE}/adjust/t1`), 1000));
    await denied(set(ref(p.db, `rooms/${CODE}/holders/t1`), p.uid));
    await denied(set(ref(p.db, `rooms/${CODE}`), null));
  });

  it('host makes teams and starts the first round', async () => {
    await hostApply(buildShuffleTeams(await read(), { targetSize: 2, minSize: 2, styles: [] }));
    let room = await read();
    expect(Object.keys(room.teams).length).toBe(2);
    expect(Object.keys(room.assign).length).toBe(5);
    await hostApply(buildNextPhase(room, plan, Date.now(), 1000)); // lobby -> intro
    room = await read();
    expect(room.state.phase).toBe('intro');
    expect(Object.keys(room.holders).length).toBe(2);
  });

  it('only the current holder can submit, only while playing, with a valid score', async () => {
    let room = await read();
    const teamId = Object.keys(room.holders)[0];
    const holder = players.find((p) => p.uid === room.holders[teamId])!;
    const notHolder = players.find((p) => teamOf(room, p.uid) === teamId && p.uid !== holder.uid)
      ?? players.find((p) => p.uid !== holder.uid)!;
    const subRef = (db: Database) => ref(db, `rooms/${CODE}/subs/${room.state.roundId}/${teamId}`);
    const sub = (uid: string, score = 50) => ({ by: uid, at: Date.now(), score, done: true });

    await denied(set(subRef(holder.db), sub(holder.uid))); // intro, not playing yet
    await hostApply(buildNextPhase(room, plan, Date.now(), 1000)); // -> playing
    room = await read();
    await denied(set(subRef(notHolder.db), sub(notHolder.uid)));
    await denied(set(subRef(holder.db), sub(holder.uid, 150)));
    await denied(set(subRef(holder.db), sub(notHolder.uid))); // pretending to be someone else
    await set(subRef(holder.db), sub(holder.uid, 77));
    expect((await read()).subs[room.state.roundId!][teamId].score).toBe(77);
  });

  it('teammates can ask to pass for their own team only, and the host handles it', async () => {
    let room = await read();
    const [t1, t2] = Object.keys(room.teams);
    const member = players.find((p) => teamOf(room, p.uid) === t1)!;
    await denied(set(ref(member.db, `rooms/${CODE}/passReq/${t2}`), { from: member.uid, at: Date.now() }));
    await set(ref(member.db, `rooms/${CODE}/passReq/${t1}`), { from: member.uid, at: Date.now() });
    const before = room.holders[t1];
    room = await read();
    await hostApply(buildPass(room, t1, false));
    room = await read();
    expect(room.holders[t1]).not.toBe(before);
    expect(room.passReq[t1]).toBeUndefined();
  });

  it('skipping still moves on; final can only be submitted in the final phase', async () => {
    let room = await read();
    const t1 = Object.keys(room.teams)[0];
    const member = players.find((p) => teamOf(room, p.uid) === t1)!;
    const fin = () => set(ref(member.db, `rooms/${CODE}/final/${t1}`), { by: member.uid, at: Date.now() });
    await denied(fin());

    await hostApply(buildSkipRound(room, plan, Date.now()));
    room = await read();
    expect(room.state.phase).toBe('results');
    expect(room.state.skipped).toBe(true);

    // Fast-forward through every remaining round.
    let guard = 0;
    while (room.state.phase !== 'final' && guard++ < 100) {
      await hostApply(buildNextPhase(room, plan, Date.now(), 1000));
      room = await read();
    }
    expect(room.state.phase).toBe('final');
    await fin();
    await denied(fin()); // only once
  });

  it('host can delete the room', async () => {
    await set(ref(host.db, `rooms/${CODE}`), null);
    expect((await get(ref(host.db, `rooms/${CODE}`))).exists()).toBe(false);
  });
});
