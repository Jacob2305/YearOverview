import type { RoundDefinition } from '../types';
import { content, type BabiesContent } from './content';
import { lazyWithPreload } from '../../ui/lazy';
import { ResultView } from './ResultView';

export const babies: RoundDefinition<BabiesContent> = {
  id: 'babies',
  title: content.title,
  instructions: content.instructions,
  content,
  // Every player has the question on their own phone; the answers are shared by the team.
  everyonePlays: true,
  // Downloaded only when needed (and preloaded during the previous results).
  Game: lazyWithPreload(() => import('./Game').then((m) => ({ default: m.Game }))),
  // Dev-only test page with bots (/dev/round/babies). Never loaded in a real game.
  Lab: import.meta.env.DEV ? lazyWithPreload(() => import('./Lab').then((m) => ({ default: m.Lab }))) : undefined,
  ResultView,
};

export default babies;
