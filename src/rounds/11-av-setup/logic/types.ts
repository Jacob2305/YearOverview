// The shared pretend computer of one team ("pc"), and what players can do to it.
// Everything is plain numbers/strings/booleans/objects so Firebase can store
// it: -1 means "not set" (Firebase drops null and empty objects).
import type { NoiseKind, ReqId, SceneKind, SettingKey } from '../content';

/** Where the computer is. Shared: everyone sees the same place. */
export type Loc = 'desktop' | 'browser' | 'meeting' | 'bait';
/**
 * Which page the browser shows (when loc = browser). `join` = the Lord's
 * Table join page, `baitJoin` = the Youth Group join page (looks the same;
 * its Join button leads to the empty bait meeting).
 */
export type Page = 'blank' | 'weather' | 'recipes' | 'join' | 'baitJoin';

export interface Person {
  id: string;          // p0, p1, … (crowd) or t1, t2 (troll)
  name: string;
  at: number;          // arrival time (play ms)
  st: 'out' | 'in' | 'left';
  order: number;       // arrival order (-1 = not here yet)
  wantNoise: boolean;  // comes in noisy if "Mute participants upon entry" is off
  wantCam: boolean;    // comes in with camera on if "Allow participants to start video" is on
  relights: boolean;   // a stopped camera turns itself back on once (if video is allowed)
  noise: NoiseKind;
  scene: SceneKind;
  mic: boolean;        // true = making noise
  cam: boolean;        // true = camera on
  relightAt: number;   // when the camera turns itself back on (-1 = never)
  relit: boolean;      // already did it once
  troll: 0 | 1 | 2;    // 1 = iPhone (7), 2 = iPhone (8) (the return)
  loudAt: number;      // troll: when their kazoo started (-1 = silent)
  leaveAt: number;     // troll: when they leave after being shut down (-1)
}

export interface PC {
  rev: number;         // +1 on every change (newer copy wins)
  t: number;           // settled up to this play time
  size: number;        // crowd size (fixed when the pc is made)
  loc: Loc;
  page: Page;
  baitLeaveAt: number; // leaving the bait meeting finishes at (-1)
  baitCount: number;   // times the team fell for the bait
  mic: boolean;        // OUR mic
  cam: boolean;        // OUR camera
  muteOnEntry: boolean;
  canStartVideo: boolean;
  avOnAt: number;      // first time our mic AND camera were both on in the meeting (-1)
  rushAt: number;      // when requirements 1-5 were first all true (-1)
  people: Record<string, Person>;
  nextOrder: number;
  doneSince: number;   // all done since (-1)
  fin: number;         // finish time, saved once (-1 = not finished)
  best: number;        // most requirements true so far
  hintAt: number;      // next hint reveal time
  revealed: Record<ReqId, number>; // when each box's hint was revealed (-1 = not)
  kazooMs: number;     // troll noise time so far (only counted when muted)
  taps: Record<string, number>; // changes made, by player id
  muteCount: number;   // participants muted by us
  relightCount: number; // cameras that turned themselves back on
}

/** What a tap does. Always SETS a value, so two taps at once agree. */
export type Move =
  | { type: 'loc'; loc: 'desktop' | 'browser' } // open / close the browser
  | { type: 'page'; page: Page }                // a bookmark (join = Lord's Table)
  | { type: 'bait' }                            // the Youth Group bookmark (opens its join page)
  | { type: 'leaveBait' }
  | { type: 'join' }                            // the Join button (Lord's Table or Youth Group page)
  | { type: 'leave' }                           // leave the Lord's Table meeting
  | { type: 'mic'; on: boolean }
  | { type: 'cam'; on: boolean }
  | { type: 'setting'; key: SettingKey; on: boolean }
  | { type: 'pMute'; id: string }
  | { type: 'pStop'; id: string }
  // /dev only
  | { type: 'devLoc'; loc: Loc; page?: Page }
  | { type: 'devSpawn' }
  | { type: 'devTroll' }
  | { type: 'devFix' };

export type Action = Move & { by: string };

export interface ActResult { ok: boolean; state: PC }
