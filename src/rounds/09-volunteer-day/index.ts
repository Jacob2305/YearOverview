import type { RoundDefinition } from '../types';
import { content, type VolunteerDayContent } from './content';
import { lazyWithPreload } from '../../ui/lazy';
import { ResultView } from './ResultView';

const def: RoundDefinition<VolunteerDayContent> = {
  id: 'volunteer-day',
  title: content.title,
  instructions: content.instructions,
  content,
  // Every player of the team plays at once (each phone gets `net`).
  everyonePlays: true,
  // Downloaded only when needed (and preloaded during the previous results).
  Game: lazyWithPreload(() => import('./Game').then((m) => ({ default: m.Game }))),
  // Dev test page with bots, lag and cheats: /dev/round/volunteer-day
  Lab: import.meta.env.DEV ? lazyWithPreload(() => import('./Lab').then((m) => ({ default: m.Lab }))) : undefined, // dev only
  // Ranked teams with points, trees and awards (small, loads with the list).
  ResultView,
};

export default def;
