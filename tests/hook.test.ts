import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => {
  const handlers: Record<string, Array<(payload: unknown) => void>> = {};
  const uIOhook = {
    on(name: string, handler: (payload: unknown) => void) {
      (handlers[name] ??= []).push(handler);
    },
    start: vi.fn(),
    stop: vi.fn(),
    emit(name: string, payload: unknown) {
      for (const handler of handlers[name] ?? []) handler(payload);
    },
    reset() {
      for (const key of Object.keys(handlers)) delete handlers[key];
    }
  };
  return { uIOhook };
});

vi.mock('uiohook-napi', () => ({ uIOhook: h.uIOhook }));

import { KeyboardHook } from '../src/main/hook';
import type { RawKeyEvent } from '../src/shared/types';

interface NativeEvent {
  keycode: number;
  time: number;
  shiftKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  metaKey: boolean;
}

function native(patch: Partial<NativeEvent> = {}): NativeEvent {
  return {
    keycode: 0x1e,
    time: 1,
    shiftKey: false,
    ctrlKey: false,
    altKey: false,
    metaKey: false,
    ...patch
  };
}

function setup(caps = false): { hook: KeyboardHook; events: RawKeyEvent[] } {
  const hook = new KeyboardHook(() => caps);
  const events: RawKeyEvent[] = [];
  hook.onEvent((event) => events.push(event));
  hook.start();
  return { hook, events };
}

beforeEach(() => {
  h.uIOhook.reset();
  h.uIOhook.start.mockClear();
  h.uIOhook.stop.mockClear();
});

describe('global keyboard hook', () => {
  it('starts and stops the native hook', () => {
    const hook = new KeyboardHook(() => false);
    expect(hook.start()).toEqual({ running: true, backend: 'uiohook' });
    expect(h.uIOhook.start).toHaveBeenCalledTimes(1);
    expect(hook.getStatus().running).toBe(true);
    hook.stop();
    expect(hook.getStatus().running).toBe(false);
    expect(h.uIOhook.stop).toHaveBeenCalledTimes(1);
  });

  it('emits physical key ids, never characters', () => {
    const { events } = setup();
    h.uIOhook.emit('keydown', native({ keycode: 0x1e }));
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ type: 'keydown', code: 'KeyA', repeat: false });
    expect(events[0]).not.toHaveProperty('char');
    expect(events[0]).not.toHaveProperty('key');
  });

  it('tracks key up and down transitions', () => {
    const { events } = setup();
    h.uIOhook.emit('keydown', native({ keycode: 0x1e, time: 10 }));
    h.uIOhook.emit('keyup', native({ keycode: 0x1e, time: 20 }));
    expect(events.map((event) => event.type)).toEqual(['keydown', 'keyup']);
    expect(events.every((event) => event.code === 'KeyA')).toBe(true);
    expect(events[1].time).toBe(20);
  });

  it('supports several keys held at once', () => {
    const { events } = setup();
    h.uIOhook.emit('keydown', native({ keycode: 0x2a, shiftKey: true })); // Shift
    h.uIOhook.emit('keydown', native({ keycode: 0x1e, shiftKey: true })); // A
    h.uIOhook.emit('keydown', native({ keycode: 0x20, shiftKey: true })); // D
    expect(events.map((event) => event.code)).toEqual(['ShiftLeft', 'KeyA', 'KeyD']);
    expect(events.every((event) => event.shift)).toBe(true);

    h.uIOhook.emit('keyup', native({ keycode: 0x2a, shiftKey: false }));
    expect(events.at(-1)?.shift).toBe(false);
  });

  it('flags OS auto-repeat instead of dropping it', () => {
    const { events } = setup();
    h.uIOhook.emit('keydown', native({ keycode: 0x1e, time: 1 }));
    h.uIOhook.emit('keydown', native({ keycode: 0x1e, time: 2 }));
    h.uIOhook.emit('keydown', native({ keycode: 0x1e, time: 3 }));
    h.uIOhook.emit('keyup', native({ keycode: 0x1e, time: 4 }));
    expect(events.map((event) => event.repeat)).toEqual([false, true, true, false]);
  });

  it('does not report a repeat after the key was released', () => {
    const { events } = setup();
    h.uIOhook.emit('keydown', native({ keycode: 0x1e }));
    h.uIOhook.emit('keyup', native({ keycode: 0x1e }));
    h.uIOhook.emit('keydown', native({ keycode: 0x1e }));
    expect(events.map((event) => event.repeat)).toEqual([false, false, false]);
  });

  it('forwards modifier state for every event', () => {
    const { events } = setup();
    h.uIOhook.emit(
      'keydown',
      native({ keycode: 0x2e, ctrlKey: true, altKey: true, shiftKey: true, metaKey: true })
    );
    expect(events[0]).toMatchObject({ ctrl: true, alt: true, shift: true, meta: true });
  });

  it('detects AltGr from the right Alt key', () => {
    const { events } = setup();
    h.uIOhook.emit('keydown', native({ keycode: 0x0e38, altKey: true }));
    h.uIOhook.emit('keydown', native({ keycode: 0x12, altKey: true, ctrlKey: true }));
    const keyE = events.at(-1);
    expect(keyE?.code).toBe('KeyE');
    expect(keyE?.altGr).toBe(true);
    h.uIOhook.emit('keyup', native({ keycode: 0x0e38 }));
    h.uIOhook.emit('keydown', native({ keycode: 0x12 }));
    expect(events.at(-1)?.altGr).toBe(false);
  });

  it('detects Ctrl+Alt as AltGr even without the right Alt scan code', () => {
    const { events } = setup();
    h.uIOhook.emit('keydown', native({ keycode: 0x12, ctrlKey: true, altKey: true }));
    expect(events[0].altGr).toBe(true);
  });

  it('reports the CapsLock state supplied by the OS', () => {
    const { events } = setup(true);
    h.uIOhook.emit('keydown', native({ keycode: 0x1e }));
    expect(events[0].caps).toBe(true);
  });

  it('survives a broken CapsLock provider', () => {
    const hook = new KeyboardHook(() => {
      throw new Error('boom');
    });
    const events: RawKeyEvent[] = [];
    hook.onEvent((event) => events.push(event));
    hook.start();
    h.uIOhook.emit('keydown', native({ keycode: 0x1e }));
    expect(events[0].caps).toBe(false);
  });

  it('counts unknown hardware codes without emitting text', () => {
    const { hook, events } = setup();
    h.uIOhook.emit('keydown', native({ keycode: 0xabcd }));
    expect(events).toHaveLength(1);
    expect(events[0].code).toBeNull();
    expect(hook.getUnknownCount()).toBe(1);
  });

  it('keeps working when a listener throws', () => {
    const hook = new KeyboardHook(() => false);
    const seen: string[] = [];
    hook.onEvent(() => {
      throw new Error('listener failure');
    });
    hook.onEvent((event) => seen.push(String(event.code)));
    hook.start();
    h.uIOhook.emit('keydown', native({ keycode: 0x1e }));
    expect(seen).toEqual(['KeyA']);
  });

  it('clears held keys and restarts after suspend/resume', () => {
    const { hook, events } = setup();
    h.uIOhook.emit('keydown', native({ keycode: 0x1e }));
    hook.stop();
    hook.restart();
    h.uIOhook.emit('keydown', native({ keycode: 0x1e }));
    expect(events.at(-1)?.repeat).toBe(false);
    expect(h.uIOhook.stop).toHaveBeenCalled();
    expect(h.uIOhook.start).toHaveBeenCalledTimes(2);
  });

  it('does not bind duplicate native listeners on restart', () => {
    const { hook, events } = setup();
    const before = events.length;
    hook.restart();
    h.uIOhook.emit('keydown', native({ keycode: 0x1e }));
    expect(events.length).toBe(before + 1);
  });
});
