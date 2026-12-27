import type { RoundDefinition } from '../types';
import { content, type NewFacesContent } from './content';
import { lazyWithPreload } from '../../ui/lazy';
import { ResultView } from './ResultView';

export const newFaces: RoundDefinition<NewFacesContent> = {
  id: 'new-faces',
  title: content.title,
  instructions: content.instructions,
  content,
  // Everyone plays on their own phone at their own pace; the round ends when the whole team is done.
  everyonePlays: true,
  // Downloaded only when needed (and preloaded during the previous results).
  Game: lazyWithPreload(() => import('./Game').then((m) => ({ default: m.Game }))),
  // Dev-only test page with bots and the pin cut-out preview (/dev/round/new-faces).
  Lab: import.meta.env.DEV ? lazyWithPreload(() => import('./Lab').then((m) => ({ default: m.Lab }))) : undefined,
  ResultView,
};

export default newFaces;
