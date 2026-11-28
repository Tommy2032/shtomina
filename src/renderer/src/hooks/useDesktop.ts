import { useEffect, useRef, useState } from 'react';
import { api } from '../bridge';
import { applyKeyEvent, releaseAll } from '../store/keys';
import {
  getTraining,
  handleChar,
  restartSession,
  startSession,
  stopSession
} from '../store/training';
import { charForCode, numpadCharForCode } from '@shared/layouts';
import { isModifierCode, resolveDomCode } from '@shared/keymap';
import { getSettings, setSettings } from '../store/settings';
import { initRuntime } from '../store/runtime';
import type { VizMode } from '@shared/types';

export const VIZ_MODES: VizMode[] = ['guidance', 'live', 'training', 'combined', 'minimal'];

/**
 * Wires the native event feed into the visual stores. Training input is only
 * accepted when no focusable window of ours is active, so typing in the
 * settings panel never counts as practice.
 */
export function useDesktopFeed(feedTraining: boolean): void {
  const feedRef = useRef(feedTraining);
  feedRef.current = feedTraining;

  useEffect(() => {
    initRuntime();

    const offKey = api.onKeyEvent((event) => {
      applyKeyEvent(event);
      if (!feedRef.current) return;
      if (event.ownUiFocused) return;
      if (event.type !== 'keydown' || event.repeat || !event.code) return;
      if (isModifierCode(event.code)) return;
      if (event.meta || (event.ctrl && !event.altGr) || (event.alt && !event.altGr)) return;

      const training = getTraining();
      if (!training.active || training.completed) return;

      let char: string | null = null;
      if (event.code === 'Enter' || event.code === 'NumpadEnter') char = '\n';
      else if (event.code === 'Tab') char = '\t';
      else
        char =
          charForCode(event.code, training.lang, { shift: event.shift, caps: event.caps }) ??
          numpadCharForCode(event.code);
      if (char === null) return;

      handleChar(char, event.code, { shift: event.shift, caps: event.caps });
    });

    const offCommand = api.onCommand((command) => {
      switch (command.type) {
        case 'training:start':
          startSession(command.options ?? {});
          break;
        case 'training:stop':
          stopSession();
          break;
        case 'training:restart':
          restartSession();
          break;
        case 'mode:next': {
          const settings = getSettings();
          const index = VIZ_MODES.indexOf(settings.vizMode);
          setSettings({ vizMode: VIZ_MODES[(index + 1) % VIZ_MODES.length] });
          break;
        }
        case 'legend:toggle': {
          const settings = getSettings();
          setSettings({ showLegend: !settings.showLegend }, true);
          break;
        }
        default:
          break;
      }
    });

    const onBlur = () => releaseAll();
    window.addEventListener('blur', onBlur);
    return () => {
      offKey();
      offCommand();
      window.removeEventListener('blur', onBlur);
    };
  }, []);
}

/**
 * Fallback input path: DOM key events. Used by the settings-window preview and
 * whenever the native global hook is unavailable.
 */
export function useDomKeyCapture(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return;
    const onDown = (event: KeyboardEvent) => {
      const code = resolveDomCode(event.code);
      if (!code) return;
      applyKeyEvent({
        type: 'keydown',
        code,
        keycode: 0,
        time: performance.now(),
        repeat: event.repeat,
        shift: event.shiftKey,
        ctrl: event.ctrlKey,
        alt: event.altKey,
        meta: event.metaKey,
        altGr: event.altKey && event.ctrlKey,
        caps: event.getModifierState?.('CapsLock') ?? false
      });
    };
    const onUp = (event: KeyboardEvent) => {
      const code = resolveDomCode(event.code);
      if (!code) return;
      applyKeyEvent({
        type: 'keyup',
        code,
        keycode: 0,
        time: performance.now(),
        repeat: false,
        shift: event.shiftKey,
        ctrl: event.ctrlKey,
        alt: event.altKey,
        meta: event.metaKey,
        altGr: false,
        caps: event.getModifierState?.('CapsLock') ?? false
      });
    };
    window.addEventListener('keydown', onDown, true);
    window.addEventListener('keyup', onUp, true);
    const onBlur = () => releaseAll();
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onDown, true);
      window.removeEventListener('keyup', onUp, true);
      window.removeEventListener('blur', onBlur);
    };
  }, [enabled]);
}

export function useNow(intervalMs: number, enabled = true): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!enabled) return;
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs, enabled]);
  return now;
}
