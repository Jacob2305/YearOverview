import type { RoundDefinition } from '../types';
import { content, type NewGoerContent } from './content';
import { lazyWithPreload } from '../../ui/lazy';
import { ResultView } from './ResultView';

export const newGoer: RoundDefinition<NewGoerContent> = {
  id: 'new-goer',
  title: content.title,
  instructions: content.instructions,
  content,
  // Every player does it on their own phone, at their own pace (no points).
  everyonePlays: true,
  // Downloaded only when needed (and preloaded during the previous results).
  Game: lazyWithPreload(() => import('./Game').then((m) => ({ default: m.Game }))),
  // Dev-only test page with bots (/dev/round/new-goer). Never loaded in a real game.
  Lab: import.meta.env.DEV ? lazyWithPreload(() => import('./Lab').then((m) => ({ default: m.Lab }))) : undefined,
  ResultView,
};

export default newGoer;
