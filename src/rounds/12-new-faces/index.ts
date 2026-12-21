import type { RoundDefinition } from '../types';
import { content, type NewFacesContent } from './content';
import { Game } from './Game';
import { ResultView } from './ResultView';

export const newFaces: RoundDefinition<NewFacesContent> = {
  id: 'new-faces',
  title: content.title,
  instructions: content.instructions,
  content,
  Game,
  ResultView,
};

export default newFaces;
