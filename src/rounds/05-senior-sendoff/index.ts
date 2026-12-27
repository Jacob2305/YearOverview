import type { RoundDefinition } from '../types';
import { content, type SeniorSendoffContent } from './content';
import { lazyWithPreload } from '../../ui/lazy';
import { ResultView } from './ResultView';

// Senior Sendoff: 3 question parts, then the college maze.
export const seniorSendoff: RoundDefinition<SeniorSendoffContent> = {
  id: 'senior-sendoff',
  title: content.title,
  instructions: content.instructions,
  content,
  // Every phone of the team plays at once (shared answers, turns in the maze).
  everyonePlays: true,
  // Downloaded only when needed (and preloaded during the previous results).
  Game: lazyWithPreload(() => import('./Game').then((m) => ({ default: m.Game }))),
  // Dev-only test page with bots (/dev/round/senior-sendoff). Never loaded in a real game.
  Lab: import.meta.env.DEV ? lazyWithPreload(() => import('./Lab').then((m) => ({ default: m.Lab }))) : undefined,
  ResultView,
};

export default seniorSendoff;
