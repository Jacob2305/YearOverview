// Who holds the phone each round. Pure functions.
//
// Rule: pick the member with the fewest turns. Ties go to whoever held it
// longest ago (never = first), then join order. So everyone gets a turn
// before anyone repeats, even with uneven teams or late joiners.
// Disconnected players are skipped unless nobody on the team is connected.
import type { TeamPlayer, Turns, TurnRecord } from './types';

const NEVER: TurnRecord = { count: 0, last: -1 };

function turnOf(turns: Turns, id: string): TurnRecord {
  return turns[id] ?? NEVER;
}

/** Members in the order they should get the phone next. */
export function holderQueue(members: readonly TeamPlayer[], turns: Turns, exclude: readonly string[] = []): TeamPlayer[] {
  let pool = members.filter((m) => m.connected && !exclude.includes(m.id));
  if (pool.length === 0) pool = members.filter((m) => !exclude.includes(m.id));
  if (pool.length === 0) pool = [...members];
  return [...pool].sort((x, y) => {
    const a = turnOf(turns, x.id);
    const b = turnOf(turns, y.id);
    return a.count - b.count || a.last - b.last || x.joinedAt - y.joinedAt || x.id.localeCompare(y.id);
  });
}

/** The next holder for a team, or null if the team is empty. */
export function pickHolder(members: readonly TeamPlayer[], turns: Turns, exclude: readonly string[] = []): string | null {
  return holderQueue(members, turns, exclude)[0]?.id ?? null;
}

/** Record that a player held the phone. `seq` should increase every round. */
export function recordTurn(turns: Turns, playerId: string, seq: number): Turns {
  const t = turnOf(turns, playerId);
  return { ...turns, [playerId]: { count: t.count + 1, last: seq } };
}

/** Undo a turn (used when someone passes and passing does not count). */
export function undoTurn(turns: Turns, playerId: string): Turns {
  const t = turnOf(turns, playerId);
  return { ...turns, [playerId]: { ...t, count: Math.max(0, t.count - 1) } };
}

/**
 * Pick holders for every team at the start of a round and record their turns.
 * Returns teamId -> playerId (empty teams are left out).
 */
export function startRoundHolders(
  teams: Record<string, readonly TeamPlayer[]>,
  turns: Turns,
  seq: number,
): { holders: Record<string, string>; turns: Turns } {
  const holders: Record<string, string> = {};
  let next = turns;
  for (const [teamId, members] of Object.entries(teams)) {
    const id = pickHolder(members, next);
    if (!id) continue;
    holders[teamId] = id;
    next = recordTurn(next, id, seq);
  }
  return { holders, turns: next };
}

/**
 * "Pass to next person". `passedThisRound` lists everyone who already
 * passed this round so the phone does not bounce back to them.
 */
export function passHolder(opts: {
  members: readonly TeamPlayer[];
  turns: Turns;
  current: string;
  passedThisRound: readonly string[];
  seq: number;
  passCountsAsTurn: boolean;
}): { holder: string; turns: Turns; passedThisRound: string[] } {
  const { members, current, seq, passCountsAsTurn } = opts;
  const passed = [...new Set([...opts.passedThisRound, current])];
  let turns = passCountsAsTurn ? opts.turns : undoTurn(opts.turns, current);

  // Prefer someone who has not passed this round; if all have, anyone but current.
  let holder = pickHolder(members, turns, passed);
  if (holder === null || passed.includes(holder)) holder = pickHolder(members, turns, [current]) ?? current;

  if (holder !== current) turns = recordTurn(turns, holder, seq);
  else if (!passCountsAsTurn) turns = recordTurn(turns, holder, seq); // nobody else: keep their turn
  return { holder, turns, passedThisRound: passed };
}
