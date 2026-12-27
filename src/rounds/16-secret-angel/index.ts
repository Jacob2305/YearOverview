import type { RoundDefinition } from '../types';
import { content, type SecretAngelContent } from './content';
import { lazyWithPreload } from '../../ui/lazy';
import { ResultView } from './ResultView';

export const secretAngel: RoundDefinition<SecretAngelContent> = {
  id: 'secret-angel',
  title: content.title,
  instructions: content.instructions,
  content,
  // Every player has the question on their own phone; the answer is shared by the team.
  everyonePlays: true,
  // Downloaded only when needed (and preloaded during the previous results).
  Game: lazyWithPreload(() => import('./Game').then((m) => ({ default: m.Game }))),
  // Dev-only test page with bots + a glasses-position tool (/dev/round/secret-angel). Never loaded in a real game.
  Lab: import.meta.env.DEV ? lazyWithPreload(() => import('./Lab').then((m) => ({ default: m.Lab }))) : undefined,
  ResultView,
};

export default secretAngel;
