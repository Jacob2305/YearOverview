import type { RoundDefinition } from '../types';
import { content, type TorontoContent } from './content';
import { lazyWithPreload } from '../../ui/lazy';
import { ResultView } from './ResultView';
import { naturalMs, turnCount } from './logic/turns';

const def: RoundDefinition<TorontoContent> = {
  id: 'toronto',
  title: content.title,
  instructions: content.instructions,
  content,
  // Every phone of a team plays at once: guesser, judge and teammates.
  everyonePlays: true,
  // One turn per player of the largest team (about 5 min for teams of 4, 7 min
  // for teams of 6). Only used if the round is timed: when untimed the core
  // ignores it and the round ends itself after the last turn.
  playMsFor: (teamSizes, c) => naturalMs(c, turnCount(teamSizes)),
  // Downloaded only when needed (and preloaded during the previous results).
  Game: lazyWithPreload(() => import('./Game').then((m) => ({ default: m.Game }))),
  // Dev-only test page (/dev/round/toronto). Never loaded in a real game.
  Lab: import.meta.env.DEV ? lazyWithPreload(() => import('./Lab').then((m) => ({ default: m.Lab }))) : undefined,
  ResultView,
};

export default def;
