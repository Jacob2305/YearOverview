// Plain data types for teams. No Firebase, no rounds.

export interface TeamPlayer {
  id: string;
  name: string;
  joinedAt: number;     // used for stable ordering
  connected: boolean;
}

export interface TeamInfo {
  id: string;
  name: string;
  color: string;
  symbol: string;       // so color is never the only cue
}

/** playerId -> teamId. A player missing from the map has no team yet. */
export type Assignments = Record<string, string>;

/** Per-player turn history for holder rotation. */
export interface TurnRecord {
  count: number;        // how many times they have held the phone
  last: number;         // sequence number of their last turn, -1 = never
}
export type Turns = Record<string, TurnRecord>;
