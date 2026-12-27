// Guards the "everything is separate" rule: a round may only import
// react, ../types, ../../ui/* and files inside its own folder
// (subfolders included, e.g. logic/ may import ../content or ../../../ui/rng).
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const roundsDir = fileURLToPath(new URL('.', import.meta.url));
const uiDir = resolve(roundsDir, '..', 'ui');
const folders = readdirSync(roundsDir).filter((f) => /^\d\d-/.test(f) && statSync(join(roundsDir, f)).isDirectory());

function filesIn(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? filesIn(p) : /\.(ts|tsx)$/.test(f) ? [p] : [];
  });
}

describe('round isolation', () => {
  it.each(folders)('%s only imports allowed modules', (folder) => {
    for (const file of filesIn(join(roundsDir, folder))) {
      const src = readFileSync(file, 'utf8');
      const imports = [...src.matchAll(/(?:import|export)[^'"]*?from\s+['"]([^'"]+)['"]/g)].map((m) => m[1]);
      for (const spec of imports) {
        // Resolve relative imports, so files in subfolders (logic/, render/...)
        // follow the same rule: own folder, src/ui, or rounds/types only.
        const target = spec.startsWith('.') ? resolve(dirname(file), spec) : null;
        const inside = (dir: string) => !!target && (target === dir || target.startsWith(dir + sep));
        const isTest = /\.test\.tsx?$/.test(file);
        const ok = spec === 'react' || spec.startsWith('react/') || (isTest && spec === 'vitest') ||
          inside(join(roundsDir, folder)) || inside(uiDir) || target === join(roundsDir, 'types');
        expect(ok, `${file} imports "${spec}"`).toBe(true);
      }
    }
  });

  it('every round folder has content.ts, Game.tsx, index.ts and README.md', () => {
    for (const folder of folders) {
      const files = readdirSync(join(roundsDir, folder));
      for (const need of ['content.ts', 'Game.tsx', 'index.ts', 'README.md']) expect(files, folder).toContain(need);
    }
  });
});
