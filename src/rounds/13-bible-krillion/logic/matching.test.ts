import { describe, expect, it } from 'vitest';
import { content } from '../content';
import { bankFor, parseAnswer, playedPrompts, TIERS } from './bank';
import { findCollisions, normalize, singular } from './matching';

const bank = (id: string) => bankFor(content.prompts.find((p) => p.id === id)!);
/** The shown name the input matches (exact or fuzzy), or the result kind. */
function hit(id: string, input: string): string {
  const b = bank(id);
  const r = b.match(input);
  if (r.kind === 'exact') return b.answers[r.index].name;
  if (r.kind === 'fuzzy') return `~${b.answers[r.index].name}`;
  return r.kind;
}

describe('answer lines', () => {
  it('parses shown names, notes and hidden spellings', () => {
    const a = parseAnswer('Cow / Ox / Bull | a note | Oxen, Cattle ', 'plankton');
    expect(a).toEqual({ name: 'Cow / Ox / Bull', terms: ['Cow', 'Ox', 'Bull', 'Oxen', 'Cattle'], tier: 'plankton', note: 'a note' });
    expect(parseAnswer('Bread', 'schooler')).toEqual({ name: 'Bread', terms: ['Bread'], tier: 'schooler', note: '' });
  });

  it('normalises and singularises', () => {
    expect(normalize("  The Camel's-Hair  Garment! ")).toBe('camels hair garment');
    expect(normalize('Énrogel')).toBe('enrogel');
    expect(singular('lentils')).toBe('lentil');
    expect(singular('phylacteries')).toBe('phylactery');
    expect(singular('emmaus')).toBe('emmaus');
    expect(singular('ox')).toBe('ox');
  });
});

describe('every prompt', () => {
  it('7 prompts are played, 2 are switched off', () => {
    expect(playedPrompts(content.prompts).map((b) => b.prompt.id)).toEqual(['animal', 'water', 'jesus-towns', 'clothing', 'weapons', 'gems', 'food']);
    expect(content.prompts.filter((p) => !p.enabled).map((p) => p.id)).toEqual(['money', 'body-idioms']);
  });

  it.each(content.prompts.map((p) => [p.id, p] as const))('%s: has all five tiers, unique ids and no alias in two answers', (_id, p) => {
    expect(p.id).toMatch(/^[a-z-]+$/);
    for (const t of TIERS) expect(p[t].length, `${p.id}: ${t}`).toBeGreaterThan(0);
    const b = bankFor(p);
    expect(findCollisions(b.answers, p.ignoreWords)).toEqual([]);
  });

  it.each(content.prompts.map((p) => [p.id, p] as const))('%s: every listed name and alias matches its own answer exactly', (_id, p) => {
    const b = bankFor(p);
    b.answers.forEach((a, i) => {
      for (const t of a.terms) expect(b.match(t), `${p.id}: "${t}"`).toEqual({ kind: 'exact', index: i });
    });
  });

  it('prompt ids are unique', () => {
    const ids = content.prompts.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('tiers', () => {
  it('five tiers, points 10/30/60/85/100', () => {
    expect(TIERS.map((t) => content.points[t])).toEqual([10, 30, 60, 85, 100]);
    expect(TIERS.map((t) => content.tiers[t].label)).toEqual(['Plankton', 'Schooler', 'Rare', 'Deep Cut', 'Krillion']);
  });

  it('a few answers land in the expected tier', () => {
    const tierOf = (id: string, input: string) => { const b = bank(id); const r = b.match(input); return r.kind === 'exact' ? b.answers[r.index].tier : r.kind; };
    expect(tierOf('animal', 'sheep')).toBe('plankton');
    expect(tierOf('animal', 'camel')).toBe('schooler');
    expect(tierOf('animal', 'fox')).toBe('rare');
    expect(tierOf('animal', 'hyrax')).toBe('deepCut');
    expect(tierOf('animal', 'hoopoe')).toBe('krillion');
  });
});

describe('matching examples', () => {
  it('bodies of water ignore river/sea/pool words', () => {
    expect(hit('water', 'jordan')).toBe('Jordan River');
    expect(hit('water', 'River Jordan')).toBe('Jordan River');
    expect(hit('water', 'the jordan river')).toBe('Jordan River');
    expect(hit('water', 'galilee')).toBe('Sea of Galilee / Sea of Tiberias / Lake of Gennesaret');
    expect(hit('water', 'Lake of Gennesaret')).toBe('Sea of Galilee / Sea of Tiberias / Lake of Gennesaret');
    expect(hit('water', 'sea of tiberias')).toBe('Sea of Galilee / Sea of Tiberias / Lake of Gennesaret');
    expect(hit('water', 'salt sea')).toBe('Dead Sea / Salt Sea');
    expect(hit('water', 'red sea')).toBe('Red Sea / Sea of Reeds');
    expect(hit('water', 'reed sea')).toBe('Red Sea / Sea of Reeds');
    expect(hit('water', 'kidron')).toBe('Brook Kidron');
    expect(hit('water', 'enrogel')).toBe('En Rogel');
    expect(hit('water', 'chebar river')).toBe('Chebar River');
    expect(hit('water', 'Hiddekel')).toBe('Tigris River / Hiddekel');
    expect(hit('water', 'jordon')).toBe('~Jordan River');
    expect(hit('water', 'Mississippi')).toBe('no_match');
  });

  it('plurals and small words do not matter', () => {
    expect(hit('animal', 'lions')).toBe('Lion');
    expect(hit('animal', 'a lamb')).toBe('Sheep / Lamb / Ram / Ewe');
    expect(hit('animal', 'OXEN')).toBe('Cattle / Cow / Bull / Ox / Calf');
    expect(hit('animal', 'wild ox')).toBe('Wild Ox / Unicorn');
    expect(hit('food', 'lentil')).toBe('Lentils / Lentil Stew');
    expect(hit('food', 'olive')).toBe('Olives');
    expect(hit('food', 'sour wine')).toBe('Vinegar / Sour Wine');
    expect(hit('food', 'wine')).toBe('Wine');
    expect(hit('clothing', 'Phylacteries')).toBe('Phylactery');
    expect(hit('clothing', 'swaddling clothes')).toBe('Swaddling Cloths / Strips of Cloth');
    expect(hit('clothing', 'camel hair')).toBe("Camel's Hair Garment");
    expect(hit('weapons', 'bow and arrows')).toBe('Bow and Arrow');
    expect(hit('weapons', 'battleaxe')).toBe('Axe / Battle Axe');
    expect(hit('weapons', 'sword')).toBe('Sword');
    expect(hit('weapons', 'short sword')).toBe('Dagger');
  });

  it('close spellings ask "did you mean"', () => {
    expect(hit('jesus-towns', 'Capernum')).toBe('~Capernaum');
    expect(hit('jesus-towns', 'Bethleham')).toBe('~Bethlehem');
    expect(hit('jesus-towns', 'Korazin')).toBe('~Chorazin');
    expect(hit('gems', 'saphire')).toBe('~Sapphire');
    expect(hit('gems', 'emrald')).toBe('~Emerald');
    expect(hit('animal', 'leapord')).toBe('~Leopard');
  });

  it('empty and unknown inputs', () => {
    expect(hit('food', '   ')).toBe('empty');
    expect(hit('food', 'pizza')).toBe('no_match');
    expect(hit('food', 'ab')).toBe('no_match');
  });
});
