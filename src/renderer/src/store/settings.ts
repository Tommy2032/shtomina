/** Settings store shared by both windows (optimistic updates + IPC sync). */

import { useSyncExternalStore } from 'react';
import { DEFAULT_SETTINGS, mergeSettings } from '@shared/settings';
import { paletteColors } from '@shared/fingers';
import type { Settings } from '@shared/types';
import { api } from '../bridge';

let state: Settings = { ...DEFAULT_SETTINGS };
const listeners = new Set<() => void>();
let initialized = false;
let pending: Partial<Settings> = {};
let timer: number | null = null;
let flushInFlight = false;

function emit(): void {
  for (const listener of listeners) listener();
}

export function getSettings(): Settings {
  return state;
}

export function subscribeSettings(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useSettings(): Settings {
  return useSyncExternalStore(subscribeSettings, getSettings, getSettings);
}

function resolvedTheme(theme: Settings['theme']): 'dark' | 'light' {
  if (theme === 'system') {
    return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }
  return theme;
}

const SPEED: Record<Settings['animationSpeed'], number> = {
  slow: 1.45,
  normal: 1,
  fast: 0.7
};

export function applyVisualSettings(settings: Settings): void {
  const root = document.documentElement;
  root.dataset.theme = resolvedTheme(settings.theme);
  root.dataset.platform = api.platform;
  root.dataset.blur = settings.blur ? '1' : '0';
  root.style.setProperty('--speed', String(SPEED[settings.animationSpeed] ?? 1));
  root.style.setProperty('--intensity', String(settings.animationIntensity));
  root.style.setProperty('--panel-alpha', String(settings.transparency));
  root.style.setProperty('--blur', settings.blur ? '18px' : '0px');
  const colors = paletteColors(settings.palette, settings.customFingerColors);
  for (const [finger, color] of Object.entries(colors)) {
    root.style.setProperty(`--f-${finger}`, color);
  }
}

export async function initSettings(): Promise<Settings> {
  if (initialized) return state;
  initialized = true;
  api.onSettings((next) => {
    state = next;
    applyVisualSettings(state);
    emit();
  });
  const loaded = await api.getSettings();
  state = loaded;
  applyVisualSettings(state);
  emit();

  if (window.matchMedia) {
    const media = window.matchMedia('(prefers-color-scheme: light)');
    media.addEventListener('change', () => {
      if (state.theme === 'system') applyVisualSettings(state);
    });
  }
  return state;
}

function flush(): void {
  if (timer !== null) {
    window.clearTimeout(timer);
    timer = null;
  }
  const patch = pending;
  pending = {};
  if (Object.keys(patch).length === 0) return;
  flushInFlight = true;
  void api
    .setSettings(patch)
    .then((next) => {
      // Do not clobber newer optimistic edits that are still queued.
      if (Object.keys(pending).length === 0) {
        state = next;
        applyVisualSettings(state);
        emit();
      }
    })
    .catch((err) => console.error('[settings] update failed', err))
    .finally(() => {
      flushInFlight = false;
    });
}

/** Optimistic update: UI reacts immediately, IPC is coalesced. */
export function setSettings(patch: Partial<Settings>, immediate = false): void {
  state = mergeSettings(state, patch);
  applyVisualSettings(state);
  emit();
  pending = { ...pending, ...patch };
  if (immediate) {
    flush();
  } else if (timer === null) {
    timer = window.setTimeout(flush, 60);
  }
}

export function isFlushing(): boolean {
  return flushInFlight;
}
