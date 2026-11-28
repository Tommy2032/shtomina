/**
 * Global keyboard hook.
 *
 * Uses libuiohook through uiohook-napi: a passive low-level hook that observes
 * hardware key events system-wide without blocking or injecting anything. The
 * hook never inspects text - it only resolves hardware scan codes to physical
 * key ids. Nothing is written to disk or sent over the network.
 */

import { uIOhook } from 'uiohook-napi';
import { resolvePhysicalCode } from '../shared/keymap';
import type { HookStatus, RawKeyEvent } from '../shared/types';

export type KeyEventListener = (event: RawKeyEvent) => void;

export class KeyboardHook {
  private listeners = new Set<KeyEventListener>();
  private bound = false;
  private started = false;
  private pressed = new Set<number>();
  private status: HookStatus = { running: false, backend: 'none' };
  private unknownEvents = 0;

  constructor(private readonly capsProvider: () => boolean) {}

  onEvent(listener: KeyEventListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  getStatus(): HookStatus {
    return { ...this.status };
  }

  getUnknownCount(): number {
    return this.unknownEvents;
  }

  private handleDown = (e: {
    keycode: number;
    time: number;
    shiftKey: boolean;
    ctrlKey: boolean;
    altKey: boolean;
    metaKey: boolean;
  }): void => {
    try {
      const repeat = this.pressed.has(e.keycode);
      this.pressed.add(e.keycode);
      this.emit('keydown', e, repeat);
    } catch (err) {
      console.error('[hook] keydown handler failed', err);
    }
  };

  private handleUp = (e: {
    keycode: number;
    time: number;
    shiftKey: boolean;
    ctrlKey: boolean;
    altKey: boolean;
    metaKey: boolean;
  }): void => {
    try {
      this.pressed.delete(e.keycode);
      this.emit('keyup', e, false);
    } catch (err) {
      console.error('[hook] keyup handler failed', err);
    }
  };

  private emit(
    type: 'keydown' | 'keyup',
    e: {
      keycode: number;
      time: number;
      shiftKey: boolean;
      ctrlKey: boolean;
      altKey: boolean;
      metaKey: boolean;
    },
    repeat: boolean
  ): void {
    const code = resolvePhysicalCode(e.keycode);
    if (!code) this.unknownEvents += 1;

    let caps = false;
    try {
      caps = this.capsProvider();
    } catch {
      caps = false;
    }

    const altGr =
      type === 'keydown'
        ? this.pressed.has(0x0e38) || (e.altKey && e.ctrlKey)
        : this.pressed.has(0x0e38);

    const payload: RawKeyEvent = {
      type,
      code,
      keycode: e.keycode,
      time: e.time,
      repeat,
      shift: Boolean(e.shiftKey),
      ctrl: Boolean(e.ctrlKey),
      alt: Boolean(e.altKey),
      meta: Boolean(e.metaKey),
      altGr,
      caps
    };

    for (const listener of this.listeners) {
      try {
        listener(payload);
      } catch (err) {
        console.error('[hook] listener failed', err);
      }
    }
  }

  start(): HookStatus {
    if (this.started) return this.getStatus();
    try {
      if (!this.bound) {
        uIOhook.on('keydown', this.handleDown);
        uIOhook.on('keyup', this.handleUp);
        this.bound = true;
      }
      uIOhook.start();
      this.started = true;
      this.status = { running: true, backend: 'uiohook' };
    } catch (err) {
      this.started = false;
      this.status = {
        running: false,
        backend: 'none',
        error: err instanceof Error ? err.message : String(err)
      };
      console.error('[hook] failed to start', err);
    }
    return this.getStatus();
  }

  stop(): void {
    if (!this.started) return;
    try {
      uIOhook.stop();
    } catch (err) {
      console.error('[hook] failed to stop', err);
    }
    this.started = false;
    this.pressed.clear();
    this.status = { running: false, backend: 'none' };
  }

  /** Called after OS suspend/resume: make sure the native hook is alive. */
  restart(): HookStatus {
    this.stop();
    return this.start();
  }
}
