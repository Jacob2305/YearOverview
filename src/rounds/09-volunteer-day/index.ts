import type { RoundDefinition } from '../types';
import { content, type VolunteerDayContent } from './content';
import { Game } from './Game';

const def: RoundDefinition<VolunteerDayContent> = {
  id: 'volunteer-day',
  title: content.title,
  instructions: content.instructions,
  content,
  Game,
};

export default def;
