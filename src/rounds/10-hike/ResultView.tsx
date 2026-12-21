import type { HikeContent } from './content';

export function ResultView({ content }: { content: HikeContent }) {
  return <div style={{ fontSize: 18, textAlign: 'center' }}>{content.resultLine}</div>;
}
