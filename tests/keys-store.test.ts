// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  applyKeyEvent,
  flashKey,
  getCapsLock,
  getEventCount,
  getKeyVisual,
  getLastEvent,
  getPressedCodes,
  releaseAll
} from '../src/renderer/src/store/keys';
import type { RawKeyEvent } from '../src/shared/types';

function event(patch: Partial<RawKeyEvent> = {}): RawKeyEvent {
  return {
    type: 'keydown',
    code: 'KeyA',
    keycode: 30,
    time: 1,
    repeat: false,
    shift: false,
    ctrl: false,
    alt: false,
    meta: false,
    altGr: false,
    caps: false,
    ...patch
  };
}

beforeEach(() => {
  releaseAll();
  vi.useRealTimers();
});

describe('per-key visual state', () => {
  it('marks a key pressed on key-down and released on key-up', () => {
    applyKeyEvent(event({ type: 'keydown' }));
    expect(getKeyVisual('KeyA').pressed).toBe(true);
    expect(getPressedCodes().has('KeyA')).toBe(true);

    applyKeyEvent(event({ type: 'keyup' }));
    expect(getKeyVisual('KeyA').pressed).toBe(false);
    expect(getPressedCodes().has('KeyA')).toBe(false);
  });

  it('increments the animation sequence on every key-down, including auto-repeat', () => {
    const start = getKeyVisual('KeyA').seq;
    applyKeyEvent(event({ type: 'keydown' }));
    expect(getKeyVisual('KeyA').seq).toBe(start + 1);
    applyKeyEvent(event({ type: 'keydown', repeat: true }));
    expect(getKeyVisual('KeyA').seq).toBe(start + 2);
    applyKeyEvent(event({ type: 'keydown', repeat: true }));
    expect(getKeyVisual('KeyA').seq).toBe(start + 3);
    expect(getKeyVisual('KeyA').pressed).toBe(true);
  });

  it('tracks several keys held at the same time', () => {
    applyKeyEvent(event({ code: 'ShiftLeft', shift: true }));
    applyKeyEvent(event({ code: 'KeyA', shift: true }));
    applyKeyEvent(event({ code: 'KeyD', shift: true }));
    expect([...getPressedCodes()].sort()).toEqual(['KeyA', 'KeyD', 'ShiftLeft']);
    expect(getKeyVisual('KeyA').pressed).toBe(true);
    expect(getKeyVisual('KeyD').pressed).toBe(true);

    applyKeyEvent(event({ code: 'KeyA', type: 'keyup', shift: true }));
    expect(getPressedCodes().has('KeyA')).toBe(false);
    expect(getPressedCodes().has('ShiftLeft')).toBe(true);
  });

  it('releases every held key when focus is lost', () => {
    applyKeyEvent(event({ code: 'ShiftLeft' }));
    applyKeyEvent(event({ code: 'KeyA' }));
    releaseAll();
    expect(getPressedCodes().size).toBe(0);
    expect(getKeyVisual('ShiftLeft').pressed).toBe(false);
    expect(getKeyVisual('KeyA').pressed).toBe(false);
  });

  it('ignores events without a resolved physical code', () => {
    const count = getEventCount();
    applyKeyEvent(event({ code: null, keycode: 0xffff }));
    expect(getPressedCodes().size).toBe(0);
    expect(getEventCount()).toBe(count + 1);
  });

  it('exposes the last event for status displays', () => {
    applyKeyEvent(event({ code: 'KeyQ', keycode: 16, shift: true }));
    expect(getLastEvent()).toMatchObject({ code: 'KeyQ', keycode: 16, shift: true });
  });

  it('mirrors the CapsLock state from the OS', () => {
    expect(getCapsLock()).toBe(false);
    applyKeyEvent(event({ caps: true }));
    expect(getCapsLock()).toBe(true);
    applyKeyEvent(event({ caps: false }));
    expect(getCapsLock()).toBe(false);
  });
});

describe('training feedback flashes', () => {
  it('shows a correct flash and clears it automatically', () => {
    vi.useFakeTimers();
    flashKey('KeyA', 'correct');
    expect(getKeyVisual('KeyA').feedback).toBe('correct');
    vi.advanceTimersByTime(500);
    expect(getKeyVisual('KeyA').feedback).toBe('none');
  });

  it('shows an incorrect flash', () => {
    vi.useFakeTimers();
    flashKey('KeyX', 'wrong');
    expect(getKeyVisual('KeyX').feedback).toBe('wrong');
    vi.advanceTimersByTime(500);
    expect(getKeyVisual('KeyX').feedback).toBe('none');
  });

  it('does not let an older timer clear a newer flash', () => {
    vi.useFakeTimers();
    flashKey('KeyA', 'wrong');
    vi.advanceTimersByTime(200);
    flashKey('KeyA', 'correct');
    vi.advanceTimersByTime(300);
    expect(getKeyVisual('KeyA').feedback).toBe('correct');
    vi.advanceTimersByTime(200);
    expect(getKeyVisual('KeyA').feedback).toBe('none');
  });

  it('ignores a missing key code', () => {
    expect(() => flashKey(null, 'correct')).not.toThrow();
  });
});
