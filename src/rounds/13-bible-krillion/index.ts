import type { RoundDefinition } from '../types';
import { content, type KrillionContent } from './content';
import { lazyWithPreload } from '../../ui/lazy';
import { ResultView } from './ResultView';

export const bibleKrillion: RoundDefinition<KrillionContent> = {
  id: 'bible-krillion',
  title: content.title,
  instructions: content.instructions,
  // Eager, answer lists included (about 15 KB of text): simple to edit in one place.
  content,
  // Everyone answers on their own phone at their own pace; the round ends when the whole team is done.
  everyonePlays: true,
  // Downloaded only when needed (and preloaded during the previous results).
  Game: lazyWithPreload(() => import('./Game').then((m) => ({ default: m.Game }))),
  // Dev-only test page with bots (/dev/round/bible-krillion). Never loaded in a real game.
  Lab: import.meta.env.DEV ? lazyWithPreload(() => import('./Lab').then((m) => ({ default: m.Lab }))) : undefined,
  ResultView,
};

export default bibleKrillion;
