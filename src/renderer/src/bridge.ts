/**
 * Bridge to the Electron main process.
 *
 * When the renderer is opened in a plain browser (design preview / visual
 * regression work) a small in-memory mock is used instead. The packaged app
 * always talks to the real preload bridge.
 */

import type { DesktopApi, Diagnostics, OverlayCommand } from '@shared/ipc';
import { DEFAULT_SETTINGS, mergeSettings } from '@shared/settings';
import type { AppStatus, LayoutInfo, RawKeyEvent, Settings } from '@shared/types';
import { VC_TO_CODE } from '@shared/keymap';

export const hasDesktopBridge = typeof window !== 'undefined' && Boolean(window.api);

type Listener<T> = (payload: T) => void;

function createMockApi(): DesktopApi {
  let settings: Settings = { ...DEFAULT_SETTINGS };
  const settingsListeners = new Set<Listener<Settings>>();
  const keyListeners = new Set<Listener<RawKeyEvent>>();
  const layoutListeners = new Set<Listener<LayoutInfo>>();
  const statusListeners = new Set<Listener<AppStatus>>();
  const commandListeners = new Set<Listener<OverlayCommand>>();
  const trainingStateListeners = new Set<Listener<boolean>>();
  let trainingActive = false;

  const status: AppStatus = {
    hook: { running: false, backend: 'none', error: 'Browser preview (no native hook).' },
    layoutDetector: { available: false, backend: 'none', error: 'Browser preview.' },
    platform: 'browser',
    version: '1.0.0-preview',
    permissions: 'Browser preview: global monitoring is disabled.'
  };

  const emitSettings = (next: Settings) => {
    settings = next;
    settingsListeners.forEach((l) => l(next));
  };

  const params = new URLSearchParams(window.location.search);
  if (params.get('demo') === '1') {
    const codes = Object.keys(VC_TO_CODE).map(Number);
    const letters = codes.filter((vc) => {
      const code = VC_TO_CODE[vc];
      return /^Key[A-Z]$/.test(code) || /^Digit[0-9]$/.test(code) || code === 'Space';
    });
    let pressed: number | null = null;
    window.setInterval(() => {
      if (pressed !== null) {
        const current = pressed;
        keyListeners.forEach((l) =>
          l({
            type: 'keyup',
            code: VC_TO_CODE[current],
            keycode: current,
            time: performance.now(),
            repeat: false,
            shift: false,
            ctrl: false,
            alt: false,
            meta: false,
            altGr: false,
            caps: false
          })
        );
        pressed = null;
        return;
      }
      const next = letters[Math.floor(Math.random() * letters.length)];
      pressed = next;
      const shift = Math.random() < 0.15;
      keyListeners.forEach((l) =>
        l({
          type: 'keydown',
          code: VC_TO_CODE[next],
          keycode: next,
          time: performance.now(),
          repeat: false,
          shift,
          ctrl: false,
          alt: false,
          meta: false,
          altGr: false,
          caps: false
        })
      );
    }, 260);
  }

  return {
    platform: 'browser',
    getSettings: async () => settings,
    setSettings: async (patch) => {
      emitSettings(mergeSettings(settings, patch));
      return settings;
    },
    resetSettings: async () => {
      emitSettings({ ...DEFAULT_SETTINGS });
      return settings;
    },
    getStatus: async () => status,
    getDiagnostics: async (): Promise<Diagnostics> => ({
      platform: 'browser',
      arch: 'web',
      versions: { app: 'preview', electron: '-', chrome: navigator.userAgent, node: '-' },
      settingsPath: 'in-memory',
      hook: status.hook,
      layoutDetector: status.layoutDetector,
      unknownKeys: 0,
      shortcut: { accelerator: settings.globalShortcut, registered: false },
      displays: [{ id: 1, bounds: { x: 0, y: 0, width: window.innerWidth, height: window.innerHeight }, primary: true }],
      overlayBounds: null,
      privacy: 'Preview mode: nothing is stored or transmitted.'
    }),
    setShortcut: async () => ({ ok: true }),
    hideOverlay: () => {},
    showOverlay: () => {},
    toggleOverlay: () => {},
    openSettings: () => {
      window.open(`${window.location.pathname}?window=settings`, '_blank');
    },
    quit: () => {},
    notify: () => {},
    beginDrag: () => {},
    endDrag: () => {},
    beginResize: () => {},
    endResize: () => {},
    windowControl: () => {},
    commandOverlay: (command) => {
      // In the browser preview there is no second window to command; the
      // settings page only shows its own controls.
      commandListeners.forEach((l) => l(command));
    },
    reportTrainingState: (active) => {
      trainingActive = Boolean(active);
      trainingStateListeners.forEach((l) => l(trainingActive));
    },
    getTrainingState: async () => trainingActive,
    onTrainingState: (cb) => {
      trainingStateListeners.add(cb);
      return () => trainingStateListeners.delete(cb);
    },
    onSettings: (cb) => {
      settingsListeners.add(cb);
      return () => settingsListeners.delete(cb);
    },
    onKeyEvent: (cb) => {
      keyListeners.add(cb);
      return () => keyListeners.delete(cb);
    },
    onLayout: (cb) => {
      layoutListeners.add(cb);
      return () => layoutListeners.delete(cb);
    },
    onStatus: (cb) => {
      statusListeners.add(cb);
      return () => statusListeners.delete(cb);
    },
    onCommand: (cb) => {
      commandListeners.add(cb);
      return () => commandListeners.delete(cb);
    },
    setLanguage: (lang) => {
      void api.setSettings({ language: lang });
    }
  };
}

export const api: DesktopApi = window.api ?? createMockApi();
