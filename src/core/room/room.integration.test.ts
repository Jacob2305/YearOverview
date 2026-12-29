// Runs against the Firebase emulator: `npm run test:rules`.
// Checks the database rules and a full room flow using the real logic.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInAnonymously } from 'firebase/auth';
import { connectDatabaseEmulator, get, getDatabase, ref, set, update, type Database } from 'firebase/database';
import { getPlan } from '../plan';
import {
  actingLeader, buildEndGame, buildPass, buildSetLeader, buildShuffleTeams, buildSkipRound, buildStartGame, buildTeamAuto,
  buildTeamNext, createRoundNet, deleteRoom, normalizeRoom, saveRoundStats, setGo, stepKey, teamOf, type Room,
  buildBackToTrail, buildKickPlayer, buildMarkDone, buildMarkOffline, buildRenamePlayer, buildReopenGame,
  buildSendToStop, buildSetRoundScore, buildSetTimerFactor, resetRoomToLobby, buildTeamRequests, requestTeam, membersOfTeam, buildAssignLateJoiners,
} from '.';

// Other ports (if 9000/9099 are taken): VITE_DB_PORT, VITE_AUTH_PORT.
const DB_PORT = Number(process.env.VITE_DB_PORT || 9000);
const AUTH_PORT = Number(process.env.VITE_AUTH_PORT || 9099);
const config = { apiKey: 'demo-key', projectId: 'demo-cbm-youth', databaseURL: `http://127.0.0.1:${DB_PORT}?ns=demo-cbm-youth-default-rtdb` };
const apps: FirebaseApp[] = [];

async function client(name: string) {
  const app = initializeApp(config, name + Math.random());
  apps.push(app);
  const auth = getAuth(app);
  connectAuthEmulator(auth, `http://127.0.0.1:${AUTH_PORT}`, { disableWarnings: true });
  const db = getDatabase(app);
  connectDatabaseEmulator(db, '127.0.0.1', DB_PORT);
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
    state: { phase: 'lobby', autoAdvance: true },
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
    await denied(set(ref(p.db, `rooms/${CODE}/leaders/t1`), p.uid));
    await denied(set(ref(p.db, `rooms/${CODE}`), null));
  });

  it('lobby: players ask to join or make a team (own request only, lobby only); the host applies it', async () => {
    const [a, b] = players;
    const styles = [{ name: 'One', color: '#f00', symbol: '1' }, { name: 'Two', color: '#0f0', symbol: '2' }];
    await requestTeam(a.db, CODE, a.uid, 'new');
    await denied(set(ref(a.db, `rooms/${CODE}/teamReq/${b.uid}`), { want: 'new', at: 1 }));
    await denied(set(ref(a.db, `rooms/${CODE}/teamReq/${a.uid}`), { want: 'x'.repeat(20), at: 1 }));
    await hostApply(buildTeamRequests(await read(), styles));
    let room = await read();
    expect(teamOf(room, a.uid)).toBe('t1');
    expect(room.leaders.t1).toBe(a.uid);
    await requestTeam(b.db, CODE, b.uid, 't1');
    await hostApply(buildTeamRequests(await read(), styles));
    room = await read();
    expect(teamOf(room, b.uid)).toBe('t1');
    expect(room.teamReq).toEqual({});
    // Not after the game started
    await hostApply({ 'state/phase': 'game' });
    await denied(requestTeam(b.db, CODE, b.uid, 'new'));
    await hostApply({ 'state/phase': 'lobby', teams: null, assign: null, leaders: null });
  });

  it('host makes teams and starts the game: every team on the trail at stop 1', async () => {
    await hostApply(buildShuffleTeams(await read(), { targetSize: 2, minSize: 2, styles: [] }));
    let room = await read();
    expect(Object.keys(room.teams).length).toBe(2);
    expect(Object.keys(room.assign).length).toBe(5);
    await hostApply(buildStartGame(room, plan));
    room = await read();
    expect(room.state.phase).toBe('game');
    expect(Object.values(room.teamState).map((t) => t.phase)).toEqual(['trail', 'trail']);
  });

  it('on the trail only the acting leader starts the stop; the host can make someone else leader', async () => {
    let room = await read();
    const [t1, t2] = Object.keys(room.teams);
    const members = players.filter((p) => teamOf(room, p.uid) === t1);
    const leader = members.find((p) => p.uid === actingLeader(room, t1))!;
    const other = members.find((p) => p.uid !== leader.uid)!;
    const key = stepKey(room.teamState[t1])!;
    expect(key.endsWith(':trail')).toBe(true);
    const auto = { graceMs: 0, scoreInLongEnough: false };

    await setGo(other.db, CODE, other.uid, key); // players may write their own trail tap
    room = await read();
    expect(buildTeamAuto(room, plan, t1, Date.now(), auto)).toBeNull(); // but it is not the leader's

    await hostApply(buildSetLeader(t1, other.uid));
    room = await read();
    expect(room.leaders[t1]).toBe(other.uid);
    await hostApply(buildTeamAuto(room, plan, t1, Date.now(), auto));
    room = await read();
    expect(room.teamState[t1].phase).toBe('intro');
    expect(room.holders[t1]).toBeDefined();
    // Team 2's stop is started by the host ("Start now").
    await hostApply(buildTeamNext(room, plan, t2, Date.now()));
    expect((await read()).teamState[t2].phase).toBe('intro');
  });

  it("players tap I'm ready for themselves only; the team starts when all tapped", async () => {
    let room = await read();
    const t1 = Object.keys(room.teams)[0];
    const members = players.filter((p) => teamOf(room, p.uid) === t1);
    const outsider = players.find((p) => teamOf(room, p.uid) !== t1)!;
    const key = stepKey(room.teamState[t1])!;
    await denied(set(ref(members[0].db, `rooms/${CODE}/go/${outsider.uid}`), key));
    await denied(set(ref(members[0].db, `rooms/${CODE}/go/${members[0].uid}`), 'x'.repeat(81)));
    for (const m of members) await setGo(m.db, CODE, m.uid, key);
    room = await read();
    const auto = { graceMs: 0, scoreInLongEnough: false };
    await hostApply(buildTeamAuto(room, plan, t1, Date.now(), auto));
    room = await read();
    expect(room.teamState[t1].phase).toBe('playing');
    const t2 = Object.keys(room.teams)[1];
    expect(room.teamState[t2].phase).toBe('intro'); // the other team waits for its own players
  });

  it('only the current holder can submit, only while THEIR TEAM plays that round, with a valid score', async () => {
    let room = await read();
    const [t1, t2] = Object.keys(room.teams);
    const roundId = room.teamState[t1].roundId!;
    const holder = players.find((p) => p.uid === room.holders[t1])!;
    const holder2 = players.find((p) => p.uid === room.holders[t2])!;
    const notHolder = players.find((p) => teamOf(room, p.uid) === t1 && p.uid !== holder.uid)
      ?? players.find((p) => p.uid !== holder.uid)!;
    const subRef = (db: Database, teamId = t1, r = roundId) => ref(db, `rooms/${CODE}/subs/${r}/${teamId}`);
    const sub = (uid: string, score = 50) => ({ by: uid, at: Date.now(), score, done: true });

    await denied(set(subRef(holder2.db, t2), sub(holder2.uid))); // team 2 is still in its intro
    await denied(set(subRef(holder.db, t1, plan[1].slot.id), sub(holder.uid))); // a round team 1 is not playing
    await denied(set(subRef(notHolder.db), sub(notHolder.uid)));
    await denied(set(subRef(holder.db), sub(holder.uid, 150)));
    await denied(set(subRef(holder.db), sub(notHolder.uid))); // pretending to be someone else
    await set(subRef(holder.db), sub(holder.uid, 77));
    expect((await read()).subs[roundId][t1].score).toBe(77);
    // Team 2 starts too (host "Start now").
    room = await read();
    await hostApply(buildTeamNext(room, plan, t2, Date.now()));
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

  it('subs accept a short progress note only', async () => {
    const room = await read();
    const teamId = Object.keys(room.holders)[0];
    const holder = players.find((p) => p.uid === room.holders[teamId])!;
    const subRef = ref(holder.db, `rooms/${CODE}/subs/${room.teamState[teamId].roundId}/${teamId}`);
    await set(subRef, { by: holder.uid, at: Date.now(), progress: 10, note: '3/4 alive' });
    await denied(set(subRef, { by: holder.uid, at: Date.now(), progress: 10, note: 'x'.repeat(61) }));
  });

  it('round stats: only the holder saves; best is kept', async () => {
    const room = await read();
    const teamId = Object.keys(room.holders)[0];
    const roundId = room.teamState[teamId].roundId!;
    const holder = players.find((p) => p.uid === room.holders[teamId])!;
    const other = players.find((p) => p.uid !== holder.uid)!;
    await saveRoundStats(holder.db, CODE, roundId, teamId, { score: 70, detail: 'good', stats: { dishes: 7 }, awards: ['💧 Most watering: Ava'] });
    await saveRoundStats(holder.db, CODE, roundId, teamId, { score: 40 });
    const saved = (await read()).stats[roundId][teamId];
    expect(saved.latest).toEqual({ score: 40 });
    expect(saved.best).toEqual({ score: 70, detail: 'good', stats: { dishes: 7 }, awards: ['💧 Most watering: Ava'] });
    await denied(saveRoundStats(other.db, CODE, roundId, teamId, { score: 100 }));
    await denied(saveRoundStats(holder.db, CODE, roundId, teamId, { score: 100, stats: { ['x'.repeat(41)]: 1 } }));
  });

  it('players mark only their own phone as ready', async () => {
    const [a, b] = players;
    await set(ref(a.db, `rooms/${CODE}/ready/${a.uid}`), 'hike');
    await denied(set(ref(a.db, `rooms/${CODE}/ready/${b.uid}`), 'hike'));
    expect((await read()).ready[a.uid]).toBe('hike');
  });

  it('multiplayer net: own state only, team members only, setOnce first wins', async () => {
    const room = await read();
    const [t1, t2] = Object.keys(room.teams);
    const [m1, m2] = players.filter((p) => teamOf(room, p.uid) === t1);
    const outsider = players.find((p) => teamOf(room, p.uid) === t2)!;
    const slot = `net/${CODE}/hike-0/${t1}`;
    const netFor = (p: { db: Database; uid: string }) =>
      createRoundNet({ db: p.db, code: CODE, uid: p.uid, teamId: teamOf(room, p.uid)!, roundId: 'hike', attempt: 0, getRoom: () => room });
    const net1 = netFor(m1);
    const net2 = netFor(m2);

    // Writing state
    await set(ref(m1.db, `${slot}/states/${m1.uid}`), { x: 1 });
    await denied(set(ref(m1.db, `${slot}/states/${m2.uid}`), { x: 2 }));
    await denied(set(ref(outsider.db, `${slot}/states/${outsider.uid}`), { x: 3 }));
    await denied(set(ref(m1.db, `${slot}/somethingElse`), 1));

    // Anyone can watch (spectating), through the RoundNet API too
    const seen = await new Promise<Record<string, unknown>>((resolve) => {
      const net3 = netFor(outsider);
      const stop = net3.onStates(t1, (st) => { if (st[m1.uid]) { stop(); resolve(st); } });
    });
    expect(seen[m1.uid]).toEqual({ x: 1 });
    expect(net1.isReporter).toBe(room.holders[t1] === m1.uid);
    expect(net1.teammates.map((p) => p.id).sort()).toEqual(players.filter((p) => teamOf(room, p.uid) === t1).map((p) => p.uid).sort());
    await expect(net1.setOnce('bad key!', 1)).rejects.toThrow();

    // setOnce: the first one wins, the second is told no
    expect(await net1.setOnce('campsite-1', { by: m1.uid })).toBe(true);
    expect(await net2.setOnce('campsite-1', { by: m2.uid })).toBe(false);
    expect((await get(ref(m2.db, `${slot}/shared/campsite-1`))).val()).toEqual({ by: m1.uid });
    await denied(set(ref(outsider.db, `${slot}/shared/other`), 1)); // not your team

    // updateShared: two phones adding at the same time both count
    const add = (net: typeof net1) => net.updateShared<number>('counter', (n) => (n ?? 0) + 1);
    const [r1, r2] = await Promise.all([add(net1), add(net2)]);
    expect(r1.ok && r2.ok).toBe(true);
    expect((await get(ref(m1.db, `${slot}/shared/counter`))).val()).toBe(2);
    expect(await net1.setOnce('counter', 99)).toBe(false); // setOnce still never overwrites
    const cancelled = await net2.updateShared<number>('counter', () => undefined);
    expect(cancelled).toEqual({ ok: false, value: 2 });
    // A fn that cancels on "nothing there yet" still sees the real value.
    expect(await net1.updateShared<number>('counter', (n) => (n === null ? undefined : n + 1))).toEqual({ ok: true, value: 3 });
    // Play clock: within the round, never backwards.
    const e1 = net1.roundElapsedMs();
    expect(e1).toBeGreaterThanOrEqual(0);
    expect(e1).toBeLessThanOrEqual(room.teamState[t1].durationMs);
    expect(net1.roundElapsedMs()).toBeGreaterThanOrEqual(e1);

    // Only the host can wipe it
    await denied(set(ref(m1.db, `net/${CODE}`), null));
    net1.dispose();
    net2.dispose();
  });

  it('teams in different rounds; a team that played every round is done; then the end', async () => {
    let room = await read();
    const [t1, t2] = Object.keys(room.teams);
    await hostApply(buildSkipRound(room, t1));
    room = await read();
    expect(room.teamState[t1]).toMatchObject({ phase: 'results', skipped: true });

    // Team 1 races through every remaining round; team 2 stays in round 1.
    let guard = 0;
    while (room.teamState[t1].phase !== 'done' && guard++ < 100) {
      await hostApply(buildTeamNext(room, plan, t1, Date.now()));
      room = await read();
      // Team 1 may be in a round team 2 has not reached.
      expect(room.teamState[t2].roundIndex).toBe(0);
    }
    expect(room.teamState[t1].phase).toBe('done');
    expect(room.teamState[t1].roundId ?? null).toBeNull(); // Firebase drops nulls
    expect(room.teamState[t2]).toMatchObject({ phase: 'playing', roundIndex: 0 });
    // The old letter puzzle path is gone: nobody may write it.
    const member = players.find((p) => teamOf(room, p.uid) === t1)!;
    await denied(set(ref(member.db, `rooms/${CODE}/final/${t1}`), { by: member.uid, at: Date.now() }));
    await hostApply(buildEndGame());
    expect((await read()).state.phase).toBe('end');
  });

  it('host tools: reopen, jump, mark done with a score, edit scores, back to the trail', async () => {
    await hostApply(buildReopenGame());
    let room = await read();
    expect(room.state.phase).toBe('game');
    const [, t2] = Object.keys(room.teams);
    await hostApply(buildSendToStop(room, plan, t2, 3));
    room = await read();
    expect(room.teamState[t2]).toMatchObject({ phase: 'trail', roundIndex: 3 });
    // the host writes a whole result (by = host) that passes the rules
    await hostApply(buildMarkDone(room, plan, t2, 64, Date.now()));
    room = await read();
    expect(room.subs[plan[3].slot.id][t2]).toMatchObject({ score: 64, done: true });
    expect(room.stats[plan[3].slot.id][t2].best?.score).toBe(64);
    expect(room.teamState[t2]).toMatchObject({ phase: 'trail', roundIndex: 4 });
    await hostApply(buildSetRoundScore(room, t2, plan[3].slot.id, 20, Date.now()));
    room = await read();
    expect(room.subs[plan[3].slot.id][t2].score).toBe(20);
    expect(room.stats[plan[3].slot.id][t2]).toMatchObject({ latest: { score: 20 }, best: { score: 64 } });
    await hostApply(buildBackToTrail(room, plan, t2));
    await hostApply(buildSetTimerFactor(0.02));
    room = await read();
    expect(room.teamState[t2]).toMatchObject({ phase: 'trail', roundIndex: 4 });
    expect(room.meta.timerFactor).toBe(0.02);
    // a player cannot use the host tools
    const p = players.find((x) => teamOf(room, x.uid) === t2)!;
    await denied(update(ref(p.db, `rooms/${CODE}`), buildSendToStop(room, plan, t2, 0)));
    await denied(set(ref(p.db, `rooms/${CODE}/subs/${plan[3].slot.id}/${t2}`), { by: p.uid, at: Date.now(), score: 100, done: true }));
  });

  it('host tools: rename, mark offline and remove a player; the removed player can see it and join again', async () => {
    let room = await read();
    const p = players[4];
    await hostApply(buildRenamePlayer(p.uid, 'Renamed'));
    await hostApply(buildMarkOffline(room, p.uid));
    room = await read();
    expect(room.players[p.uid]).toMatchObject({ name: 'Renamed', connected: false });
    // other players still cannot remove anyone
    await denied(set(ref(players[0].db, `rooms/${CODE}/players/${p.uid}`), null));
    await hostApply(buildKickPlayer(room, p.uid, false));
    // the removed phone can still read the room (to show "removed by the host")
    const seen = normalizeRoom((await get(ref(p.db, `rooms/${CODE}`))).val())!;
    expect(seen.players[p.uid]).toBeUndefined();
    expect(seen.assign[p.uid]).toBeUndefined();
    // its "offline" write cannot make a half player entry
    await denied(set(ref(p.db, `rooms/${CODE}/players/${p.uid}/connected`), false));
    // and it can join again with the code
    await set(ref(p.db, `rooms/${CODE}/players/${p.uid}`), { name: 'Back', joinedAt: Date.now(), connected: true });
    expect((await read()).players[p.uid].name).toBe('Back');
  });

  it('host tools: reset to the lobby keeps players and teams, clears progress and multiplayer data', async () => {
    const before = await read();
    await resetRoomToLobby(host.db, CODE);
    const room = await read();
    expect(room.state.phase).toBe('lobby');
    expect(room.teamState).toEqual({});
    expect(room.subs).toEqual({});
    expect(room.stats).toEqual({});
    expect(Object.keys(room.players).length).toBe(Object.keys(before.players).length);
    expect(room.teams).toEqual(before.teams);
    expect((await get(ref(host.db, `net/${CODE}`))).exists()).toBe(false);
    // start again so the delete test below has multiplayer data to remove
    await set(ref(players[0].db, `net/${CODE}/x-0/${teamOf(room, players[0].uid)}/shared/k`), 1);
  });

  it('spectators: a player can switch to watching and back, is never on a team list, and screens are private to their owner', async () => {
    const p = players[1], other = players[2];
    const at = (db: Database, path: string) => ref(db, path);
    // the same swap joinAsSpectator does, in one update
    await update(at(p.db, `rooms/${CODE}`), {
      [`spectators/${p.uid}`]: { name: 'Watcher', joinedAt: 5, connected: true },
      [`players/${p.uid}`]: null, [`go/${p.uid}`]: null, [`ready/${p.uid}`]: null,
    });
    let room = await read();
    expect(room.players[p.uid]).toBeUndefined();
    expect(room.spectators[p.uid].name).toBe('Watcher');
    for (const t of Object.keys(room.teams)) expect(membersOfTeam(room, t).some((m) => m.id === p.uid)).toBe(false);
    expect(Object.keys(buildAssignLateJoiners({ ...room, state: { ...room.state, phase: 'game' } }) ?? {})).not.toContain(`assign/${p.uid}`);

    // whose screen they watch: only they can say
    await set(at(p.db, `rooms/${CODE}/spectators/${p.uid}/watching`), other.uid);
    await denied(set(at(other.db, `rooms/${CODE}/spectators/${p.uid}/watching`), players[0].uid));
    await denied(set(at(p.db, `rooms/${CODE}/spectators/${p.uid}/hack`), 1));

    // a player sends only their own screen; a spectator sends none
    const shot = { key: { id: 1, html: '<b>👑</b>' }, w: 375, h: 667 };
    await set(at(other.db, `net/${CODE}/screens/${other.uid}`), shot);
    await update(at(other.db, `net/${CODE}/screens/${other.uid}`), { patch: { id: 1, a: 3, z: 4, mid: 'x' }, w: 375, h: 667 });
    expect((await get(at(p.db, `net/${CODE}/screens/${other.uid}/patch/mid`))).val()).toBe('x');
    await denied(set(at(p.db, `net/${CODE}/screens/${other.uid}`), shot));
    await denied(set(at(p.db, `net/${CODE}/screens/${p.uid}`), shot));
    await set(at(other.db, `net/${CODE}/screens/${other.uid}`), null);

    // back to playing
    await set(at(p.db, `rooms/${CODE}/players/${p.uid}`), { name: 'Watcher', joinedAt: 6, connected: true });
    await set(at(p.db, `rooms/${CODE}/spectators/${p.uid}`), null);
    room = await read();
    expect(room.players[p.uid].name).toBe('Watcher');
    expect(room.spectators).toEqual({});
  });

  it('host can delete the room and its multiplayer data', async () => {
    expect((await get(ref(host.db, `net/${CODE}`))).exists()).toBe(true);
    await deleteRoom(host.db, CODE);
    expect((await get(ref(host.db, `rooms/${CODE}`))).exists()).toBe(false);
    expect((await get(ref(host.db, `net/${CODE}`))).exists()).toBe(false);
  });
});
