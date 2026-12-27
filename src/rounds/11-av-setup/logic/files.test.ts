import { describe, expect, it } from 'vitest';
import { content, REQ_IDS, type FsItem } from '../content';
import { allFiles, extOf, findAll, findItem, hostOf, isFolder, listFolder, openResult, pickFor } from './files';

const fs = content.fs;

describe('the laptop files', () => {
  it('finds things by path', () => {
    expect(findItem(fs, [])).toBe(fs);
    expect(findItem(fs, ['Documents', 'Sign-ups', 'potluck sign-up.txt'])?.text).toContain('POTLUCK');
    expect(findItem(fs, ['Documents', 'nope'])).toBeNull();
    expect(findItem(fs, ['Desktop', 'instructions.txt', 'deeper'])).toBeNull();
  });

  it('lists folders first, then files', () => {
    const list = listFolder(findItem(fs, ['Desktop'])!);
    const firstFile = list.findIndex((k) => !isFolder(k));
    expect(firstFile).toBeGreaterThan(0);
    expect(list.slice(firstFile).every((k) => !isFolder(k))).toBe(true);
    expect(listFolder({ name: 'empty', kids: [] })).toEqual([]);
  });

  it('has the folders the desktop and Explorer need, and no duplicate names in a folder', () => {
    expect(isFolder(findItem(fs, [content.desktop.desktopFolder])!)).toBe(true);
    expect(isFolder(findItem(fs, [content.desktop.trashFolder])!)).toBe(true);
    const walk = (f: FsItem) => {
      const names = (f.kids ?? []).map((k) => k.name);
      expect(new Set(names).size, f.name).toBe(names.length);
      (f.kids ?? []).filter(isFolder).forEach(walk);
    };
    walk(fs);
  });

  it('start menu "Recommended" files all exist', () => {
    for (const p of content.desktop.startRecent) expect(findItem(fs, p), p.join('/')).not.toBeNull();
  });

  it('opens text in Notepad and everything else in a window with a joke', () => {
    const open = (f: FsItem) => openResult(f, content.extOpens, content.extNope, 'x');
    expect(open({ name: 'a.txt', text: 'hi' })).toEqual({ notepad: true });
    expect(open({ name: 'a.txt', text: '' })).toEqual({ notepad: true });
    expect(open({ name: 'slides.PPTX' })).toEqual({ notepad: false, app: 'slides', message: content.extNope.pptx });
    expect(open({ name: 'a.jpg' })).toMatchObject({ app: 'photo' });
    expect(open({ name: 'a.mp4' })).toMatchObject({ app: 'video' });
    expect(open({ name: 'a.exe' })).toMatchObject({ app: 'installer' });
    expect(open({ name: 'weird.abc' })).toEqual({ notepad: false, app: 'unknown', message: 'x' });
    expect(open({ name: 'k.mp3', nope: 'own' })).toEqual({ notepad: false, app: 'music', message: 'own' });
    expect(open({ name: 'k.mp3', opens: 'zip' })).toMatchObject({ app: 'zip' });
    expect(extOf('New folder (3)')).toBe('');
  });

  it('every file opens some window (Notepad or a viewer), with something to show', () => {
    const files = allFiles(fs);
    expect(files.length).toBeGreaterThan(30);
    const apps = Object.keys(content.viewer.apps);
    for (const { file, path } of files) {
      const r = openResult(file, content.extOpens, content.extNope, content.text.fileNope);
      if (r.notepad) continue;
      const where = path.join('/');
      expect(apps, where).toContain(r.app);
      expect(r.app, `${where} has no viewer for its type`).not.toBe('unknown');
      expect(r.message.length, where).toBeGreaterThan(0);
    }
    expect(pickFor('IMG.jpg', content.viewer.pics)).toBe(pickFor('IMG.jpg', content.viewer.pics));
  });
});

describe('instructions.txt', () => {
  const text = findItem(fs, ['Desktop', 'instructions.txt'])?.text ?? '';

  it('is on the desktop and in Documents', () => {
    expect(findAll(fs, 'instructions.txt')).toEqual([['Desktop', 'instructions.txt'], ['Documents', 'instructions.txt']]);
    expect(findItem(fs, ['Documents', 'instructions.txt'])?.text).toBe(text);
  });

  it('lists all six boxes, in order, with the real setting names and hold time', () => {
    let at = -1;
    for (const id of REQ_IDS) {
      const i = text.indexOf(content.reqs[id].rule);
      expect(i, id).toBeGreaterThan(at);
      at = i;
    }
    expect(text).toContain(content.text.settingLabel.muteOnEntry);
    expect(text).toContain(content.text.settingLabel.canStartVideo);
    expect(text).toContain(`${content.doneHoldMs / 1000} seconds`);
    expect(text).toMatch(/Chrome/);
    expect(text).toMatch(/password/i);
  });

  it('gives each box its steps, naming the real buttons and menus', () => {
    for (const id of REQ_IDS) {
      expect(content.reqs[id].how.length, id).toBeGreaterThan(0);
      for (const step of content.reqs[id].how) expect(text, id).toContain(step.trim());
    }
    const steps = (id: 'muteOnEntry' | 'noVideo') => content.reqs[id].how.join(' ');
    const where = { hostTools: content.text.hostTools, participants: content.meetingText.more };
    expect(steps('muteOnEntry')).toContain(where[content.settingsMenu.muteOnEntry]);
    expect(steps('noVideo')).toContain(where[content.settingsMenu.canStartVideo]);
    expect(text).toContain(`"${content.meetingText.unmute}"`);
    expect(text).toContain(`"${content.meetingText.startVideo}"`);
    expect(text).toContain(`"${content.meetingText.mute}"`);
    expect(text).toContain(`"${content.meetingText.stopVideo}"`);
  });
});

describe('Chrome address bar', () => {
  it('shows the site name of what was typed', () => {
    expect(hostOf('https://www.example.com/a/b?c')).toBe('www.example.com');
    expect(hostOf('  zoom.us/j/123 ')).toBe('zoom.us');
    expect(hostOf('free pizza')).toBe('free pizza');
    expect(hostOf('http://')).toBe('');
  });
});
