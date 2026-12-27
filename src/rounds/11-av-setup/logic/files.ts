// Small pure helpers for the laptop's files (File Explorer, Notepad) and
// Chrome's address bar. A path is a list of names from "This PC" down,
// e.g. ['Documents', 'Sign-ups', 'potluck sign-up.txt']. [] = This PC.
import type { FsItem, OpenKind } from '../content';

export const isFolder = (it: FsItem) => Array.isArray(it.kids);

/** The thing at `path`, or null if there is nothing there. */
export function findItem(root: FsItem, path: string[]): FsItem | null {
  let at: FsItem = root;
  for (const name of path) {
    const next = at.kids?.find((k) => k.name === name);
    if (!next) return null;
    at = next;
  }
  return at;
}

/** A folder's contents: folders first (in their order), then files. */
export function listFolder(folder: FsItem): FsItem[] {
  const kids = folder.kids ?? [];
  return [...kids.filter(isFolder), ...kids.filter((k) => !isFolder(k))];
}

/** A file's extension, lower case ('' if none). */
export const extOf = (name: string) => (name.includes('.') ? (name.split('.').pop() ?? '').toLowerCase() : '');

/**
 * What opening a file does: Notepad (it has text), or another window
 * (`app`: Photos, Media Player, PowerPoint, Setup, …) with a joke line.
 * `extOpens` / `extNope` = window and joke per extension; `fallback` = the
 * joke for everything else (those open "How do you want to open this file?").
 */
export type Opened = { notepad: true } | { notepad: false; app: OpenKind; message: string };
export function openResult(file: FsItem, extOpens: Record<string, OpenKind>, extNope: Record<string, string>, fallback: string): Opened {
  if (file.text !== undefined) return { notepad: true };
  const ext = extOf(file.name);
  return { notepad: false, app: file.opens ?? extOpens[ext] ?? 'unknown', message: file.nope ?? extNope[ext] ?? fallback };
}

/** Every file (not folder) in the files, with its path. */
export function allFiles(root: FsItem, at: string[] = []): { file: FsItem; path: string[] }[] {
  const out: { file: FsItem; path: string[] }[] = [];
  for (const k of root.kids ?? []) {
    const p = [...at, k.name];
    if (isFolder(k)) out.push(...allFiles(k, p));
    else out.push({ file: k, path: p });
  }
  return out;
}

/** A steady pick from a list for a name (the same name always gets the same one). */
export function pickFor<T>(name: string, list: T[]): T {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return list[h % list.length];
}

/** Every path to a thing with this name (for tests and "where is it"). */
export function findAll(root: FsItem, name: string, at: string[] = []): string[][] {
  const out: string[][] = [];
  for (const k of root.kids ?? []) {
    const p = [...at, k.name];
    if (k.name === name) out.push(p);
    if (isFolder(k)) out.push(...findAll(k, name, p));
  }
  return out;
}

/** The site name Chrome shows for what was typed: "https://a.com/b" → "a.com". */
export function hostOf(typed: string): string {
  const t = typed.trim().replace(/^[a-z][a-z0-9+.-]*:\/\//i, '');
  return t.split(/[/?#]/)[0] || t;
}
