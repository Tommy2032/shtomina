import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('electron', () => ({
  app: { getPath: () => os.tmpdir() }
}));

import { SettingsStore } from '../src/main/settingsStore';
import { DEFAULT_SETTINGS } from '../src/shared/settings';

const dirs: string[] = [];

function tempFile(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sfk-settings-'));
  dirs.push(dir);
  return path.join(dir, 'settings.json');
}

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch {
      /* ignore */
    }
  }
});

describe('settings persistence', () => {
  it('starts with defaults when no file exists', () => {
    const file = tempFile();
    const store = new SettingsStore(file);
    expect(store.load()).toEqual(DEFAULT_SETTINGS);
  });

  it('writes updates atomically and reads them back', () => {
    const file = tempFile();
    const store = new SettingsStore(file);
    store.load();
    store.update({ theme: 'light', language: 'ru', transparency: 0.5 });
    store.flush();

    expect(fs.existsSync(file)).toBe(true);
    expect(fs.existsSync(`${file}.tmp`)).toBe(false);
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    expect(raw.theme).toBe('light');
    expect(raw.language).toBe('ru');
    expect(raw.transparency).toBe(0.5);

    const reloaded = new SettingsStore(file);
    expect(reloaded.load()).toMatchObject({ theme: 'light', language: 'ru', transparency: 0.5 });
  });

  it('persists the overlay position and size', () => {
    const file = tempFile();
    const store = new SettingsStore(file);
    store.load();
    store.update({ overlayBounds: { x: 10, y: 20, width: 900, height: 500 } });
    store.flush();
    const reloaded = new SettingsStore(file);
    expect(reloaded.load().overlayBounds).toEqual({ x: 10, y: 20, width: 900, height: 500 });
  });

  it('notifies subscribers on every change', () => {
    const file = tempFile();
    const store = new SettingsStore(file);
    store.load();
    const seen: string[] = [];
    store.onChange((next) => seen.push(next.theme));
    store.update({ theme: 'light' });
    store.update({ theme: 'dark' });
    expect(seen).toEqual(['light', 'dark']);
    store.flush();
  });

  it('survives a corrupt settings file and keeps a backup', () => {
    const file = tempFile();
    fs.writeFileSync(file, '{ this is not json', 'utf8');
    const store = new SettingsStore(file);
    const loaded = store.load();
    expect(loaded).toEqual(DEFAULT_SETTINGS);
    store.flush();
    const backups = fs.readdirSync(path.dirname(file)).filter((name) => name.endsWith('.bak'));
    expect(backups).toHaveLength(1);
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    expect(raw.version).toBe(DEFAULT_SETTINGS.version);
  });

  it('repairs out-of-range values on load', () => {
    const file = tempFile();
    fs.writeFileSync(file, JSON.stringify({ ...DEFAULT_SETTINGS, transparency: 12, scale: 0 }), 'utf8');
    const store = new SettingsStore(file);
    const loaded = store.load();
    expect(loaded.transparency).toBe(1);
    expect(loaded.scale).toBe(0.6);
    store.flush();
  });

  it('resets to defaults and clears custom values', () => {
    const file = tempFile();
    const store = new SettingsStore(file);
    store.load();
    store.update({ theme: 'light', customFingerColors: null });
    const reset = store.reset();
    expect(reset).toEqual(DEFAULT_SETTINGS);
    store.flush();
    const reloaded = new SettingsStore(file);
    expect(reloaded.load()).toEqual(DEFAULT_SETTINGS);
  });

  it('reports the settings file path for diagnostics', () => {
    const file = tempFile();
    const store = new SettingsStore(file);
    expect(store.getFilePath()).toBe(file);
  });
});
