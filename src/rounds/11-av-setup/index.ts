import type { RoundDefinition } from '../types';
import { content, type AvContent } from './content';
import { lazyWithPreload } from '../../ui/lazy';
import { ResultView } from './ResultView';

export const avSetup: RoundDefinition<AvContent> = {
  id: 'av-setup',
  title: content.title,
  instructions: content.instructions,
  content,
  // Every player of a team sees and taps the same pretend computer.
  everyonePlays: true,
  // Downloaded only when needed (and preloaded during the previous results).
  Game: lazyWithPreload(() => import('./Game').then((m) => ({ default: m.Game }))),
  // Dev-only test page (/dev/round/av-setup). Never loaded in a real game.
  Lab: import.meta.env.DEV ? lazyWithPreload(() => import('./Lab').then((m) => ({ default: m.Lab }))) : undefined,
  ResultView,
};

export default avSetup;
