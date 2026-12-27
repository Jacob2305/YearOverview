// The owner's own troll clip and sound (optional). Any file in this folder
// with one of these extensions is bundled; content.ts names which ones to use.
// A missing file is fine: the game falls back to the drawn teapot and the
// kazoo made in code.
const files = import.meta.glob('./*.{mp4,webm,mov,gif,png,jpg,jpeg,webp,mp3,m4a,ogg,wav}', {
  query: '?url', import: 'default', eager: true,
}) as Record<string, string>;

/** URL of a file in troll/, or undefined if it is not there. */
export function trollFile(name: string): string | undefined {
  return name ? files[`./${name}`] : undefined;
}

export const isVideo = (name: string) => /\.(mp4|webm|mov)$/i.test(name);
