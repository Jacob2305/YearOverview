import type { RoundDefinition } from '../types';
import { content, type YwcContent } from './content';
import { lazyWithPreload } from '../../ui/lazy';
import { ResultView } from './ResultView';

const def: RoundDefinition<YwcContent> = {
  id: 'ywc',
  title: content.title,
  instructions: content.instructions,
  content,
  // Everyone plays on their own phone at their own pace; the round ends when the whole team is done.
  everyonePlays: true,
  // Downloaded only when needed (and preloaded during the previous results).
  Game: lazyWithPreload(() => import('./Game').then((m) => ({ default: m.Game }))),
  // Dev-only test page with bots, Jump to part and Reshuffle (/dev/round/ywc). Never loaded in a real game.
  Lab: import.meta.env.DEV ? lazyWithPreload(() => import('./Lab').then((m) => ({ default: m.Lab }))) : undefined,
  ResultView,
};

export default def;
