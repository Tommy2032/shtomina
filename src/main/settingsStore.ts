/**
 * Persistent settings store. JSON file in the per-user app data directory,
 * written atomically (temp file + rename) and debounced.
 */

import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_SETTINGS,
  mergeSettings,
  parseSettings,
  sanitizeSettings,
  serializeSettings
} from '../shared/settings';
import type { Settings } from '../shared/types';

export class SettingsStore {
  private readonly filePath: string;
  private data: Settings = { ...DEFAULT_SETTINGS };
  private listeners = new Set<(settings: Settings) => void>();
  private timer: NodeJS.Timeout | null = null;

  constructor(filePath?: string) {
    this.filePath = filePath ?? path.join(app.getPath('userData'), 'settings.json');
  }

  load(): Settings {
    try {
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = parseSettings(raw);
      this.data = parsed.settings;
      if (parsed.recovered) {
        try {
          fs.copyFileSync(this.filePath, `${this.filePath}.corrupt-${Date.now()}.bak`);
        } catch {
          /* best effort */
        }
        this.scheduleWrite();
      }
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code !== 'ENOENT') console.error('[settings] read failed, using defaults', err);
      this.data = { ...DEFAULT_SETTINGS };
      this.scheduleWrite();
    }
    return this.data;
  }

  get(): Settings {
    return this.data;
  }

  getFilePath(): string {
    return this.filePath;
  }

  update(patch: Partial<Settings>): Settings {
    this.data = mergeSettings(this.data, patch);
    this.scheduleWrite();
    this.emit();
    return this.data;
  }

  replace(settings: Settings): Settings {
    this.data = sanitizeSettings(settings);
    this.scheduleWrite();
    this.emit();
    return this.data;
  }

  reset(): Settings {
    this.data = { ...DEFAULT_SETTINGS };
    this.scheduleWrite();
    this.emit();
    return this.data;
  }

  onChange(listener: (settings: Settings) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    for (const listener of this.listeners) {
      try {
        listener(this.data);
      } catch (err) {
        console.error('[settings] listener failed', err);
      }
    }
  }

  private scheduleWrite(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = null;
      this.flush();
    }, 250);
  }

  flush(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    try {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
      const tmp = `${this.filePath}.tmp`;
      fs.writeFileSync(tmp, serializeSettings(this.data), 'utf8');
      fs.renameSync(tmp, this.filePath);
    } catch (err) {
      console.error('[settings] write failed', err);
    }
  }
}
