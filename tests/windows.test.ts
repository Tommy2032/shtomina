import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => {
  interface FakeOptions {
    x?: number;
    y?: number;
    width?: number;
    height?: number;
    [key: string]: unknown;
  }

  class FakeWebContents {
    send = vi.fn();
    setWindowOpenHandler = vi.fn();
  }

  class FakeBrowserWindow {
    static instances: FakeBrowserWindow[] = [];
    static getAllWindows = () => FakeBrowserWindow.instances.filter((win) => !win.destroyed);
    static fromWebContents = () => null;

    options: FakeOptions;
    bounds: { x: number; y: number; width: number; height: number };
    visible = false;
    destroyed = false;
    focused = false;
    minimized = false;
    maximized = false;
    alwaysOnTop: Array<unknown> = [];
    ignoreMouse: Array<unknown> = [];
    webContents = new FakeWebContents();
    private listeners: Record<string, Array<(...args: unknown[]) => void>> = {};

    constructor(options: FakeOptions) {
      this.options = options;
      this.bounds = {
        x: options.x ?? 0,
        y: options.y ?? 0,
        width: options.width ?? 800,
        height: options.height ?? 400
      };
      FakeBrowserWindow.instances.push(this);
    }

    once(name: string, handler: (...args: unknown[]) => void) {
      (this.listeners[name] ??= []).push(handler);
    }

    on(name: string, handler: (...args: unknown[]) => void) {
      (this.listeners[name] ??= []).push(handler);
    }

    emit(name: string, ...args: unknown[]) {
      for (const handler of this.listeners[name] ?? []) handler(...args);
    }

    setAlwaysOnTop(flag: boolean, level?: string) {
      this.alwaysOnTop = [flag, level];
    }

    setSkipTaskbar() {}
    setVisibleOnAllWorkspaces() {}
    setIgnoreMouseEvents(ignore: boolean, options?: unknown) {
      this.ignoreMouse = [ignore, options];
    }
    showInactive() {
      this.visible = true;
    }
    show() {
      this.visible = true;
    }
    hide() {
      this.visible = false;
    }
    focus() {
      this.focused = true;
    }
    minimize() {
      this.minimized = true;
    }
    maximize() {
      this.maximized = true;
    }
    unmaximize() {
      this.maximized = false;
    }
    restore() {
      this.minimized = false;
    }
    isMinimized() {
      return this.minimized;
    }
    isMaximized() {
      return this.maximized;
    }
    isFocused() {
      return this.focused;
    }
    isVisible() {
      return this.visible;
    }
    isDestroyed() {
      return this.destroyed;
    }
    getNativeWindowHandle() {
      return Buffer.alloc(8);
    }
    getBounds() {
      return { ...this.bounds };
    }
    setBounds(next: Partial<typeof this.bounds>) {
      this.bounds = { ...this.bounds, ...next };
    }
    loadFile() {
      return Promise.resolve();
    }
    loadURL() {
      return Promise.resolve();
    }
    close() {
      this.destroyed = true;
    }
    destroy() {
      this.destroyed = true;
    }
  }

  const state = {
    displays: [
      { id: 1, workArea: { x: 0, y: 0, width: 1920, height: 1040 } },
      { id: 2, workArea: { x: 1920, y: 0, width: 1600, height: 900 } }
    ],
    cursor: { x: 0, y: 0 }
  };

  const screen = {
    getAllDisplays: () => state.displays,
    getPrimaryDisplay: () => state.displays[0],
    getCursorScreenPoint: () => ({ ...state.cursor })
  };

  return { FakeBrowserWindow, screen, state };
});

vi.mock('electron', () => ({
  BrowserWindow: h.FakeBrowserWindow,
  screen: h.screen
}));

import { OverlayController, SettingsWindowController } from '../src/main/windows';
import { DEFAULT_SETTINGS } from '../src/shared/settings';
import type { Settings } from '../src/shared/types';

function settings(patch: Partial<Settings> = {}): Settings {
  return { ...DEFAULT_SETTINGS, overlayBounds: null, ...patch };
}

type FakeWin = InstanceType<typeof h.FakeBrowserWindow>;

function makeOverlay(patch: Partial<Settings> = {}) {
  const changes: Array<{ x: number; y: number; width: number; height: number }> = [];
  const overlay = new OverlayController('preload.js', settings(patch), (bounds) => changes.push(bounds));
  const win = overlay.create() as unknown as FakeWin;
  return { overlay, win, changes };
}

beforeEach(() => {
  h.FakeBrowserWindow.instances = [];
  h.state.cursor = { x: 0, y: 0 };
  vi.useRealTimers();
});

describe('overlay window', () => {
  it('is transparent, frameless, non-activating and skips the taskbar', () => {
    const { win } = makeOverlay();
    expect(win.options).toMatchObject({
      frame: false,
      transparent: true,
      focusable: false,
      skipTaskbar: true,
      resizable: true,
      movable: true,
      hasShadow: false,
      show: false
    });
    expect(win.options.backgroundColor).toBe('#00000000');
    expect(win.options.minWidth).toBe(430);
    expect(win.options.minHeight).toBe(220);
  });

  it('stays above other windows without stealing focus', () => {
    const { win } = makeOverlay();
    expect(win.alwaysOnTop).toEqual([true, 'screen-saver']);
    expect(win.options.focusable).toBe(false);
    // A non-activating window is shown with showInactive, never with focus().
    win.emit('ready-to-show');
    expect(win.visible).toBe(true);
    expect(win.focused).toBe(false);
  });

  it('honours the always-on-top setting at creation time', () => {
    const { win } = makeOverlay({ alwaysOnTop: false });
    expect(win.alwaysOnTop).toEqual([false, 'screen-saver']);
  });

  it('enables click-through with event forwarding', () => {
    const { win } = makeOverlay({ clickThrough: true });
    expect(win.ignoreMouse).toEqual([true, { forward: true }]);
  });

  it('applies click-through and always-on-top changes live', () => {
    const { overlay, win } = makeOverlay();
    expect(win.ignoreMouse).toEqual([false, { forward: true }]);
    const prev = settings();
    overlay.applySettings(settings({ clickThrough: true, alwaysOnTop: false }), prev);
    expect(win.ignoreMouse).toEqual([true, { forward: true }]);
    expect(win.alwaysOnTop).toEqual([false, 'screen-saver']);
  });

  it('resizes the window when the keyboard structure changes', () => {
    const { overlay, win, changes } = makeOverlay();
    const before = win.getBounds();
    overlay.applySettings(settings({ showNumpad: false, showNavCluster: false }), settings());
    expect(win.getBounds().width).toBeLessThan(before.width);
    expect(changes).toHaveLength(1);
  });

  it('resizes the window when switching to and from minimal mode', () => {
    const { overlay, win } = makeOverlay();
    const combinedBounds = win.getBounds();
    overlay.applySettings(settings({ vizMode: 'minimal' }), settings({ vizMode: 'combined' }));
    const minimalBounds = win.getBounds();
    expect(minimalBounds.height).toBeLessThan(combinedBounds.height);

    overlay.applySettings(settings({ vizMode: 'combined' }), settings({ vizMode: 'minimal' }));
    expect(win.getBounds().height).toBe(combinedBounds.height);
  });

  it('resizes guidance overlay when training starts and stops', () => {
    const { overlay, win } = makeOverlay({ vizMode: 'guidance' });
    const idleBounds = win.getBounds();
    overlay.setTrainingActive(true);
    expect(win.getBounds().height).toBeGreaterThan(idleBounds.height);
    overlay.setTrainingActive(false);
    expect(win.getBounds().height).toBe(idleBounds.height);
  });

  it('keeps updated settings when showing the overlay after applySettings', () => {
    const { overlay, win } = makeOverlay({ alwaysOnTop: true });
    overlay.applySettings(settings({ alwaysOnTop: false }), settings({ alwaysOnTop: true }));
    overlay.show();
    expect(win.alwaysOnTop).toEqual([false, 'screen-saver']);
  });

  it('shows, hides and toggles without activating', () => {
    const { overlay, win } = makeOverlay();
    overlay.show();
    expect(win.visible).toBe(true);
    expect(win.focused).toBe(false);
    expect(overlay.isVisible()).toBe(true);
    overlay.toggle();
    expect(win.visible).toBe(false);
    overlay.toggle();
    expect(win.visible).toBe(true);
    overlay.hide();
    expect(overlay.isVisible()).toBe(false);
  });

  it('moves the window while dragging and persists the final bounds', () => {
    vi.useFakeTimers();
    const { overlay, win, changes } = makeOverlay();
    win.setBounds({ x: 50, y: 60, width: 800, height: 400 });
    h.state.cursor = { x: 100, y: 100 };
    overlay.beginDrag();
    h.state.cursor = { x: 220, y: 180 };
    vi.advanceTimersByTime(20);
    expect(win.getBounds()).toMatchObject({ x: 170, y: 140 });
    overlay.endDrag();
    expect(changes.at(-1)).toMatchObject({ x: 170, y: 140, width: 800, height: 400 });
    overlay.destroy();
  });

  it('resizes from the south-east corner', () => {
    vi.useFakeTimers();
    const { overlay, win, changes } = makeOverlay();
    win.setBounds({ x: 100, y: 100, width: 800, height: 400 });
    h.state.cursor = { x: 900, y: 500 };
    overlay.beginResize('se');
    h.state.cursor = { x: 1000, y: 560 };
    vi.advanceTimersByTime(20);
    expect(win.getBounds()).toMatchObject({ x: 100, y: 100, width: 900, height: 460 });
    overlay.endResize();
    expect(changes.at(-1)).toMatchObject({ width: 900, height: 460 });
    overlay.destroy();
  });

  it('resizes from the north-west corner and keeps the minimum size', () => {
    vi.useFakeTimers();
    const { overlay, win } = makeOverlay();
    win.setBounds({ x: 300, y: 300, width: 800, height: 400 });
    h.state.cursor = { x: 300, y: 300 };
    overlay.beginResize('nw');
    h.state.cursor = { x: 900, y: 900 };
    vi.advanceTimersByTime(20);
    const bounds = win.getBounds();
    expect(bounds.width).toBe(430);
    expect(bounds.height).toBe(220);
    expect(bounds.x).toBe(300 + 800 - 430);
    expect(bounds.y).toBe(300 + 400 - 220);
    overlay.destroy();
  });

  it('re-centres the overlay when a monitor disappears', () => {
    const { overlay, win } = makeOverlay();
    win.setBounds({ x: 2600, y: 200, width: 800, height: 400 });
    h.state.displays = [{ id: 1, workArea: { x: 0, y: 0, width: 1920, height: 1040 } }];
    overlay.handleDisplayChange();
    const bounds = win.getBounds();
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(1920);
    overlay.destroy();
    h.state.displays = [
      { id: 1, workArea: { x: 0, y: 0, width: 1920, height: 1040 } },
      { id: 2, workArea: { x: 1920, y: 0, width: 1600, height: 900 } }
    ];
  });

  it('keeps the saved position when it is still reachable', () => {
    const bounds = { x: 2400, y: 100, width: 800, height: 400 };
    const overlay = new OverlayController('preload.js', settings({ overlayBounds: bounds }), () => {});
    const win = overlay.create() as unknown as FakeWin;
    expect(win.getBounds()).toMatchObject({ x: 2400, y: 100 });
    overlay.destroy();
  });
});

describe('settings window', () => {
  it('is focusable, frameless and reuses the same instance', () => {
    const controller = new SettingsWindowController('preload.js');
    const win = controller.open() as unknown as FakeWin;
    expect(win.options).toMatchObject({ frame: false, show: false });
    expect(win.options.focusable).not.toBe(false);
    expect(controller.isOpen()).toBe(true);
    expect(controller.isFocused()).toBe(false);
    // Opening an existing window focuses it instead of creating a second one.
    expect(controller.open()).toBe(win);
    expect(controller.isFocused()).toBe(true);
    win.emit('ready-to-show');
    expect(win.visible).toBe(true);
    controller.close();
    expect(controller.isOpen()).toBe(false);
  });

  it('restores a minimised settings window', () => {
    const controller = new SettingsWindowController('preload.js');
    const win = controller.open() as unknown as FakeWin;
    win.minimize();
    controller.open();
    expect(win.minimized).toBe(false);
    expect(win.visible).toBe(true);
    controller.close();
  });
});
