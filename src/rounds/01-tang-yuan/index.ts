import type { RoundDefinition } from '../types';
import { content, type TangYuanContent } from './content';
import { Game } from './Game';

export const tangYuan: RoundDefinition<TangYuanContent> = {
  id: 'tang-yuan',
  title: content.title,
  instructions: content.instructions,
  content,
  Game,
};

export default tangYuan;
