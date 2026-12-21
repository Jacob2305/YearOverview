// The shared contract every round follows.
// Rounds know nothing about teams, Firebase or the scoreboard:
// they get props and report a score from 0 to 100.
import type { ComponentType } from 'react';

export interface RoundResult {
  score: number; // 0-100
  detail?: string; // short text for the results screen, e.g. "7 caught"
}

export interface RoundProps<C> {
  content: C;
  seed: string; // same seed for all teams, so it is fair
  durationMs: number;
  timeLeftMs: number; // updates a few times a second
  paused: boolean;
  onProgress?: (percent: number) => void; // 0-100, call sparingly (on change)
  // Call exactly once. When timeLeftMs reaches 0, report the partial score.
  onFinish: (result: RoundResult) => void;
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
  ResultView?: ComponentType<{ content: C; seed: string }>;
}
