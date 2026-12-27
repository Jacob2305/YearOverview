// The shared contract every round follows.
// Rounds know nothing about teams, Firebase or the scoreboard:
// they get props and report a score from 0 to 100.
import type { ComponentType } from 'react';

export interface RoundResult {
  score: number; // 0-100
  detail?: string; // short text for the results screen, e.g. "7 caught"
  // Optional numbers saved per team in the room (e.g. raw points, stars).
  // The core keeps the latest and the best (by score) across replays and
  // passes them to ResultView as `results`.
  stats?: Record<string, number>;
  // Optional fun lines saved with the stats, e.g. "💧 Most watering: Amy".
  // Up to 6, each up to 60 characters.
  awards?: string[];
}

/** One team's saved result for a round, for leaderboards in ResultView. */
export interface TeamRoundResult {
  teamId: string; name: string; color: string; symbol: string;
  latest?: RoundResult; // most recent attempt
  best?: RoundResult;   // best attempt so far (by score)
}

export interface RoundProps<C> {
  content: C;
  seed: string; // same seed for all teams, so it is fair
  durationMs: number;
  timeLeftMs: number; // updates a few times a second
  paused: boolean;
  // True for rounds with no timer (`timer: false` in game.config.ts): show no
  // countdown, give no points for time, and call onFinish yourself when the
  // player/team is done. durationMs/timeLeftMs are then only a hidden safety
  // cap; timeLeftMs still reaches 0 if the host presses "End now" (report the
  // partial score then, as usual).
  untimed?: boolean;
  // True when this phone should be silent: the player's own mute, or the
  // host pressed "Stop all sound". Rounds with sound must obey it at once.
  muted?: boolean;
  // 0-100, call sparingly (on change). `note` is a short line for the host
  // screen, e.g. "3/4 alive · try 2".
  onProgress?: (percent: number, note?: string) => void;
  // Call exactly once. When timeLeftMs reaches 0, report the partial score.
  onFinish: (result: RoundResult) => void;
  // Only for rounds with `everyonePlays`. Lets the phones of a team talk to
  // each other without the round knowing about Firebase.
  net?: RoundNet;
}

/** A player as a multiplayer round sees them. */
export interface NetPlayer { id: string; name: string; connected: boolean }

/** A team as a multiplayer round sees it (used for spectating). */
export interface NetTeam { id: string; name: string; color: string; symbol: string; members: NetPlayer[] }

/**
 * Talking to other phones during a multiplayer round. Provided by the core
 * (real one = Firebase, fake one with bots = ui/fakeNet.ts for /dev).
 * Everything is scoped to this round and this attempt of it, so a host
 * "Replay round" starts clean.
 */
export interface RoundNet {
  me: { id: string; name: string; teamId: string };
  /** My team, me included. A live value: read it again when you need it. */
  readonly teammates: NetPlayer[];
  /** Every team, for spectating. A live value. */
  readonly teams: NetTeam[];
  /**
   * My team's 👑 leader right now (the host's pick, or the next connected
   * teammate if the leader is offline). A live value. Use it for "the leader
   * picks" choices; null = nobody online.
   */
  readonly leaderId: string | null;
  /** True on the one phone per team whose onFinish/onProgress count. */
  readonly isReporter: boolean;
  /** Milliseconds, the same clock on every phone. */
  serverNow(): number;
  /**
   * Milliseconds of play since the round started, the same on every phone.
   * Stops while the host has paused, so timers built on it pause too.
   */
  roundElapsedMs(): number;
  /** My latest state in my team (frequent, latest wins). Keep it small. Throttle it yourself. */
  sendState(state: unknown): void;
  /** Latest state of every player of a team, keyed by player id. Returns unsubscribe. */
  onStates(teamId: string, cb: (states: Record<string, unknown>) => void): () => void;
  /**
   * Write a value for my team only if nobody has written that key yet.
   * Resolves true if this phone was first. Keys: letters, digits, - and _ only.
   */
  setOnce(key: string, value: unknown): Promise<boolean>;
  /** Every setOnce value of a team so far, keyed by key. Returns unsubscribe. */
  onShared(teamId: string, cb: (shared: Record<string, unknown>) => void): () => void;
  /**
   * Change a shared value of my team in a transaction (e.g. a whole kitchen).
   * `fn` gets the current value (null if none) and returns the new one, or
   * undefined to cancel. It may run more than once, so keep it pure.
   * Resolves ok=false if cancelled, with the value as it is now.
   * Same key space as setOnce; onShared reports these values too.
   */
  updateShared<T>(key: string, fn: (current: T | null) => T | undefined): Promise<{ ok: boolean; value: T }>;
}

export interface RoundDefinition<C = any> {
  id: string;
  title: string;
  instructions: string; // one or two short sentences
  content: C;
  Game: ComponentType<RoundProps<C>>;
  // Shown on teammates' phones instead of "Huddle around [name]!"
  TeammateView?: ComponentType<{ content: C; seed: string }>;
  // Shown on the host screen during results (e.g. the answer)
  // `results` = every team's saved stats for this round (see RoundResult.stats).
  ResultView?: ComponentType<{ content: C; seed: string; results?: TeamRoundResult[] }>;
  // Every player of a team runs Game at once (they get `net`), instead of
  // one phone holder with the team huddled around it.
  everyonePlays?: boolean;
  // Optional test page for /dev/round/:id (e.g. bots, lag slider).
  Lab?: ComponentType;
  // Optional: how long the playing phase should be (ms, at normal speed) for
  // these team sizes (players per active team). Used instead of the fixed
  // playMs in game.config.ts, e.g. "one turn per player of the largest team".
  playMsFor?: (teamSizes: number[], content: C) => number;
}
