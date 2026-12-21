import type { RoundDefinition } from '../types';
import { content, type FloodedBathroomContent } from './content';
import { Game } from './Game';

const def: RoundDefinition<FloodedBathroomContent> = {
  id: 'flooded-bathroom',
  title: content.title,
  instructions: content.instructions,
  content,
  Game,
};

export default def;
