// A fake RoundNet for /dev test pages: everything stays in memory, with
// optional lag and dropped messages. Bots get their own RoundNet from the
// same store, so to a round a bot looks exactly like another phone.
import type { NetPlayer, NetTeam, RoundNet } from '../rounds/types';

export interface FakeNetOptions {
  teams: NetTeam[]; // every player, bots included, listed in their team
  lagMs?: number; // delay before others see a message
  dropRate?: number; // 0..1, share of sendState messages that are lost
}

type Listener = (v: Record<string, unknown>) => void;

export interface FakeNet {
  /** A RoundNet for one player (you, or a bot). */
  netFor(playerId: string): RoundNet;
  setLag(ms: number): void;
  setDropRate(rate: number): void;
  /** Mark a player online/offline (shows in teammates/teams). */
  setConnected(playerId: string, connected: boolean): void;
  /** Play clock for roundElapsedMs (default: ms since the fake net was made, never paused). */
  setClock(fn: () => number): void;
  /** Forget all states and shared values (e.g. a fresh test run). */
  reset(): void;
}

export function createFakeNet(opts: FakeNetOptions): FakeNet {
  let lagMs = opts.lagMs ?? 0;
  let dropRate = opts.dropRate ?? 0;
  const teams: NetTeam[] = opts.teams.map((t) => ({ ...t, members: t.members.map((m) => ({ ...m })) }));
  const states: Record<string, Record<string, unknown>> = {};
  const shared: Record<string, Record<string, unknown>> = {};
  const stateListeners: Record<string, Set<Listener>> = {};
  const sharedListeners: Record<string, Set<Listener>> = {};
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const startedAt = Date.now();
  let clock = () => Date.now() - startedAt;

  const teamOfPlayer = (id: string) => teams.find((t) => t.members.some((m) => m.id === id));
  const later = (fn: () => void) => {
    if (lagMs <= 0) { fn(); return; }
    const t = setTimeout(() => { timers.delete(t); fn(); }, lagMs);
    timers.add(t);
  };
  const emit = (listeners: Record<string, Set<Listener>>, store: Record<string, Record<string, unknown>>, teamId: string) => {
    const snapshot = { ...(store[teamId] ?? {}) };
    later(() => listeners[teamId]?.forEach((cb) => cb(snapshot)));
  };
  const subscribe = (listeners: Record<string, Set<Listener>>, store: Record<string, Record<string, unknown>>, teamId: string, cb: Listener) => {
    (listeners[teamId] ??= new Set()).add(cb);
    const snapshot = { ...(store[teamId] ?? {}) };
    later(() => { if (listeners[teamId]?.has(cb)) cb(snapshot); });
    return () => { listeners[teamId]?.delete(cb); };
  };

  return {
    netFor(playerId) {
      const team = teamOfPlayer(playerId);
      if (!team) throw new Error(`fakeNet: ${playerId} is not on a team`);
      const me = team.members.find((m) => m.id === playerId) as NetPlayer;
      return {
        me: { id: me.id, name: me.name, teamId: team.id },
        get teammates() { return team.members.map((m) => ({ ...m })); },
        get teams() { return teams.map((t) => ({ ...t, members: t.members.map((m) => ({ ...m })) })); },
        // The first connected member leads (the first member if nobody is).
        get leaderId() { return (team.members.find((m) => m.connected) ?? team.members[0])?.id ?? null; },
        get isReporter() { return team.members[0]?.id === playerId; },
        serverNow: () => Date.now(),
        roundElapsedMs: () => clock(),
        sendState(state) {
          if (Math.random() < dropRate) return;
          (states[team.id] ??= {})[playerId] = state;
          emit(stateListeners, states, team.id);
        },
        onStates: (teamId, cb) => subscribe(stateListeners, states, teamId, cb),
        async setOnce(key, value) {
          const s = (shared[team.id] ??= {});
          if (key in s) return false;
          s[key] = value;
          emit(sharedListeners, shared, team.id);
          return true;
        },
        onShared: (teamId, cb) => subscribe(sharedListeners, shared, teamId, cb),
        async updateShared<T>(key: string, fn: (current: T | null) => T | undefined) {
          // In memory there are no races, so this is one plain step.
          const s = (shared[team.id] ??= {});
          const current = (key in s ? s[key] : null) as T | null;
          const next = fn(current === null ? null : structuredClone(current));
          if (next === undefined) return { ok: false, value: current as T };
          s[key] = next;
          emit(sharedListeners, shared, team.id);
          return { ok: true, value: next };
        },
      };
    },
    setLag(ms) { lagMs = ms; },
    setDropRate(rate) { dropRate = rate; },
    setClock(fn) { clock = fn; },
    setConnected(playerId, connected) {
      const m = teamOfPlayer(playerId)?.members.find((x) => x.id === playerId);
      if (m) m.connected = connected;
    },
    reset() {
      timers.forEach(clearTimeout);
      timers.clear();
      for (const k of Object.keys(states)) delete states[k];
      for (const k of Object.keys(shared)) delete shared[k];
      for (const t of Object.keys(stateListeners)) emit(stateListeners, states, t);
      for (const t of Object.keys(sharedListeners)) emit(sharedListeners, shared, t);
    },
  };
}
