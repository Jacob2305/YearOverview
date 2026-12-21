import type { RoundDefinition } from '../types';
import { content, type FnbsDashContent } from './content';
import { Game } from './Game';

const def: RoundDefinition<FnbsDashContent> = {
  id: 'fnbs-dash',
  title: content.title,
  instructions: content.instructions,
  content,
  Game,
};

export default def;
