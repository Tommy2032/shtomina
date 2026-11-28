/**
 * Per-key visual state with per-key subscriptions, so a keystroke re-renders a
 * single key instead of the whole keyboard.
 */

import { useSyncExternalStore } from 'react';
import type { RawKeyEvent } from '@shared/types';

export type Feedback = 'none' | 'correct' | 'wrong';

export interface KeyVisual {
  pressed: boolean;
  /** Increments on every key-down (including auto-repeat) to restart ripples. */
  seq: number;
  feedback: Feedback;
  feedbackSeq: number;
}

const EMPTY: KeyVisual = Object.freeze({ pressed: false, seq: 0, feedback: 'none', feedbackSeq: 0 });

const visuals = new Map<string, KeyVisual>();
const keyListeners = new Map<string, Set<() => void>>();
const globalListeners = new Set<() => void>();
const pressedCodes = new Set<string>();
const flashTimers = new Map<string, number>();

let lastEvent: RawKeyEvent | null = null;
let eventCount = 0;
let capsLock = false;
const lockListeners = new Set<() => void>();

function notify(code: string): void {
  const set = keyListeners.get(code);
  if (set) for (const listener of set) listener();
}

function notifyAll(): void {
  for (const listener of globalListeners) listener();
}

function update(code: string, patch: Partial<KeyVisual>): void {
  const prev = visuals.get(code) ?? EMPTY;
  visuals.set(code, { ...prev, ...patch });
  notify(code);
}

export function getKeyVisual(code: string): KeyVisual {
  return visuals.get(code) ?? EMPTY;
}

export function getPressedCodes(): ReadonlySet<string> {
  return pressedCodes;
}

export function getLastEvent(): RawKeyEvent | null {
  return lastEvent;
}

export function getEventCount(): number {
  return eventCount;
}

export function applyKeyEvent(event: RawKeyEvent): void {
  lastEvent = event;
  eventCount += 1;
  if (event.caps !== capsLock) {
    capsLock = event.caps;
    for (const listener of lockListeners) listener();
  }
  const code = event.code;
  if (code) {
    const prev = visuals.get(code) ?? EMPTY;
    if (event.type === 'keydown') {
      pressedCodes.add(code);
      visuals.set(code, { ...prev, pressed: true, seq: prev.seq + 1 });
      notify(code);
    } else {
      pressedCodes.delete(code);
      visuals.set(code, { ...prev, pressed: false });
      notify(code);
    }
  }
  notifyAll();
}

export function releaseAll(): void {
  for (const code of pressedCodes) {
    const prev = visuals.get(code) ?? EMPTY;
    visuals.set(code, { ...prev, pressed: false });
    notify(code);
  }
  pressedCodes.clear();
  notifyAll();
}

export function flashKey(code: string | null, feedback: Exclude<Feedback, 'none'>): void {
  if (!code) return;
  const prev = visuals.get(code) ?? EMPTY;
  const feedbackSeq = prev.feedbackSeq + 1;
  visuals.set(code, { ...prev, feedback, feedbackSeq });
  notify(code);
  const existing = flashTimers.get(code);
  if (existing) window.clearTimeout(existing);
  const timer = window.setTimeout(() => {
    flashTimers.delete(code);
    const current = visuals.get(code);
    if (!current || current.feedbackSeq !== feedbackSeq) return;
    visuals.set(code, { ...current, feedback: 'none' });
    notify(code);
  }, 430);
  flashTimers.set(code, timer);
}

export function subscribeKey(code: string, listener: () => void): () => void {
  let set = keyListeners.get(code);
  if (!set) {
    set = new Set();
    keyListeners.set(code, set);
  }
  set.add(listener);
  return () => {
    set?.delete(listener);
    if (set && set.size === 0) keyListeners.delete(code);
  };
}

export function subscribeAll(listener: () => void): () => void {
  globalListeners.add(listener);
  return () => globalListeners.delete(listener);
}

export function useKeyVisual(code: string): KeyVisual {
  return useSyncExternalStore(
    (listener) => subscribeKey(code, listener),
    () => getKeyVisual(code),
    () => EMPTY
  );
}

/** Whole-keyboard subscription, used sparingly (e.g. "is any key down"). */
export function useKeyStats(): { count: number; last: RawKeyEvent | null } {
  return useSyncExternalStore(
    subscribeAll,
    () => snapshot(),
    () => snapshot()
  );
}

let cachedSnapshot = { count: 0, last: null as RawKeyEvent | null };
function snapshot(): { count: number; last: RawKeyEvent | null } {
  if (cachedSnapshot.count !== eventCount || cachedSnapshot.last !== lastEvent) {
    cachedSnapshot = { count: eventCount, last: lastEvent };
  }
  return cachedSnapshot;
}

export function getCapsLock(): boolean {
  return capsLock;
}

export function useCapsLock(): boolean {
  return useSyncExternalStore(
    (listener) => {
      lockListeners.add(listener);
      return () => lockListeners.delete(listener);
    },
    getCapsLock,
    () => false
  );
}
