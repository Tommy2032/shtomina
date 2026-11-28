/**
 * Window controllers: the always-on-top non-activating keyboard overlay and
 * the focusable settings window.
 */

import { BrowserWindow, screen, type Display } from 'electron';
import path from 'node:path';
import type { OverlayBounds, Settings } from '../shared/types';
import type { ResizeEdge } from '../shared/ipc';
import {
  MIN_HEIGHT,
  MIN_WIDTH,
  clampDuringDrag,
  clampToDisplays,
  computeOverlaySize,
  defaultOverlayBounds,
  isSameBounds,
  type Bounds,
  type DisplayInfo
} from './geometry';
import { registerOwnWindow, unregisterOwnWindow } from './system';

export function displaysInfo(): DisplayInfo[] {
  return screen.getAllDisplays().map((d: Display) => ({ id: d.id, workArea: d.workArea }));
}

export function hwndOf(win: BrowserWindow): number {
  try {
    const handle = win.getNativeWindowHandle();
    if (handle.length >= 8) return Number(handle.readBigUInt64LE(0));
    return handle.readUInt32LE(0);
  } catch {
    return 0;
  }
}

function rendererUrl(): string | undefined {
  return process.env['ELECTRON_RENDERER_URL'];
}

export function loadRoute(win: BrowserWindow, route: 'overlay' | 'settings'): Promise<void> {
  const base = rendererUrl();
  if (base) return win.loadURL(`${base}?window=${route}`);
  return win.loadFile(path.join(__dirname, '../renderer/index.html'), { query: { window: route } });
}

export class OverlayController {
  private win: BrowserWindow | null = null;
  private dragTimer: NodeJS.Timeout | null = null;
  private dragOffset = { x: 0, y: 0 };
  private resizeState: { bounds: Bounds; cursor: { x: number; y: number }; edge: ResizeEdge } | null =
    null;
  private resizeTimer: NodeJS.Timeout | null = null;
  private lastSaved: Bounds | null = null;
  private trainingActive = false;

  constructor(
    private readonly preload: string,
    private settings: Settings,
    private readonly onBoundsChange: (bounds: OverlayBounds) => void
  ) {}

  get window(): BrowserWindow | null {
    return this.win;
  }

  private sizeOptions(settings: Settings): Settings & { trainingActive: boolean } {
    return { ...settings, trainingActive: this.trainingActive };
  }

  create(): BrowserWindow {
    if (this.win && !this.win.isDestroyed()) return this.win;

    const sized = this.sizeOptions(this.settings);
    const size = computeOverlaySize(sized);
    const bounds = this.settings.overlayBounds
      ? clampToDisplays(this.settings.overlayBounds, displaysInfo())
      : defaultOverlayBounds(sized, displaysInfo(), screen.getPrimaryDisplay().id);

    const win = new BrowserWindow({
      x: bounds.x,
      y: bounds.y,
      width: bounds.width || size.width,
      height: bounds.height || size.height,
      minWidth: MIN_WIDTH,
      minHeight: MIN_HEIGHT,
      show: false,
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      resizable: true,
      movable: true,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      focusable: false,
      hasShadow: false,
      acceptFirstMouse: true,
      title: 'Shtomina',
      webPreferences: {
        preload: this.preload,
        sandbox: false,
        contextIsolation: true,
        nodeIntegration: false,
        spellcheck: false,
        backgroundThrottling: false,
        devTools: !process.env['SFK_NO_DEVTOOLS']
      }
    });

    win.setAlwaysOnTop(this.settings.alwaysOnTop, 'screen-saver');
    win.setSkipTaskbar(true);
    win.setIgnoreMouseEvents(this.settings.clickThrough, { forward: true });
    if (process.platform === 'darwin') {
      win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    }

    const hwnd = hwndOf(win);
    registerOwnWindow(hwnd);

    win.once('ready-to-show', () => {
      if (this.settings.showOnStartup) win.showInactive();
    });

    win.on('closed', () => {
      unregisterOwnWindow(hwnd);
      this.win = null;
    });

    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

    void loadRoute(win, 'overlay');
    this.win = win;
    this.lastSaved = { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height };
    return win;
  }

  show(): void {
    const win = this.create();
    if (!win.isVisible()) win.showInactive();
    win.setAlwaysOnTop(this.settings.alwaysOnTop, 'screen-saver');
  }

  hide(): void {
    if (this.win && !this.win.isDestroyed()) this.win.hide();
  }

  toggle(): void {
    if (this.win && !this.win.isDestroyed() && this.win.isVisible()) this.hide();
    else this.show();
  }

  isVisible(): boolean {
    return Boolean(this.win && !this.win.isDestroyed() && this.win.isVisible());
  }

  applySettings(next: Settings, prev: Settings): void {
    this.settings = next;
    const win = this.win;
    if (!win || win.isDestroyed()) return;

    if (next.alwaysOnTop !== prev.alwaysOnTop) {
      win.setAlwaysOnTop(next.alwaysOnTop, 'screen-saver');
    }
    if (next.clickThrough !== prev.clickThrough) {
      win.setIgnoreMouseEvents(next.clickThrough, { forward: true });
    }
    if (next.overlayBounds === null && prev.overlayBounds !== null) {
      this.resetPosition(next);
    }

    const structureChanged =
      next.vizMode !== prev.vizMode ||
      next.density !== prev.density ||
      next.scale !== prev.scale ||
      next.showFunctionKeys !== prev.showFunctionKeys ||
      next.showNavCluster !== prev.showNavCluster ||
      next.showNumpad !== prev.showNumpad ||
      next.showToolbar !== prev.showToolbar ||
      next.showTrainingPanel !== prev.showTrainingPanel ||
      next.showLegend !== prev.showLegend;

    if (structureChanged) {
      this.resizeToFit(next);
    }
  }

  setTrainingActive(active: boolean): void {
    if (this.trainingActive === active) return;
    const prevSize = computeOverlaySize({ ...this.settings, trainingActive: this.trainingActive });
    this.trainingActive = active;
    const nextSize = computeOverlaySize({ ...this.settings, trainingActive: this.trainingActive });
    if (prevSize.width !== nextSize.width || prevSize.height !== nextSize.height) {
      this.resizeToFit(this.settings);
    }
  }

  private resizeToFit(settings: Settings): void {
    const win = this.win;
    if (!win || win.isDestroyed()) return;
    const size = computeOverlaySize(this.sizeOptions(settings));
    const old = win.getBounds();
    if (old.width === size.width && old.height === size.height) return;
    const centeredX = Math.round(old.x + (old.width - size.width) / 2);
    const anchoredY = Math.round(old.y + (old.height - size.height));
    const clamped = clampToDisplays(
      { x: centeredX, y: anchoredY, width: size.width, height: size.height },
      displaysInfo()
    );
    win.setBounds(clamped);
    this.persistBounds(clamped);
  }

  beginDrag(): void {
    const win = this.win;
    if (!win || win.isDestroyed()) return;
    this.stopDrag();
    const cursor = screen.getCursorScreenPoint();
    const bounds = win.getBounds();
    this.dragOffset = { x: cursor.x - bounds.x, y: cursor.y - bounds.y };
    this.dragTimer = setInterval(() => {
      const current = this.win;
      if (!current || current.isDestroyed()) return;
      const point = screen.getCursorScreenPoint();
      const b = current.getBounds();
      const target = clampDuringDrag(
        {
          x: point.x - this.dragOffset.x,
          y: point.y - this.dragOffset.y,
          width: b.width,
          height: b.height
        },
        displaysInfo()
      );
      current.setBounds({ x: target.x, y: target.y, width: b.width, height: b.height });
    }, 8);
  }

  endDrag(): void {
    this.stopDrag();
    const win = this.win;
    if (!win || win.isDestroyed()) return;
    const clamped = clampToDisplays(win.getBounds(), displaysInfo());
    win.setBounds(clamped);
    this.persistBounds(clamped);
  }

  private stopDrag(): void {
    if (this.dragTimer) {
      clearInterval(this.dragTimer);
      this.dragTimer = null;
    }
  }

  beginResize(edge: ResizeEdge): void {
    const win = this.win;
    if (!win || win.isDestroyed()) return;
    this.endResize();
    this.resizeState = {
      bounds: win.getBounds(),
      cursor: screen.getCursorScreenPoint(),
      edge
    };
    this.resizeTimer = setInterval(() => this.tickResize(), 8);
  }

  private tickResize(): void {
    const win = this.win;
    const state = this.resizeState;
    if (!win || win.isDestroyed() || !state) return;
    const point = screen.getCursorScreenPoint();
    const dx = point.x - state.cursor.x;
    const dy = point.y - state.cursor.y;
    const start = state.bounds;
    let { x, y, width, height } = start;

    if (state.edge.includes('e')) width = start.width + dx;
    if (state.edge.includes('s')) height = start.height + dy;
    if (state.edge.includes('w')) {
      x = start.x + dx;
      width = start.width - dx;
    }
    if (state.edge.includes('n')) {
      y = start.y + dy;
      height = start.height - dy;
    }

    if (width < MIN_WIDTH) {
      if (state.edge.includes('w')) x -= MIN_WIDTH - width;
      width = MIN_WIDTH;
    }
    if (height < MIN_HEIGHT) {
      if (state.edge.includes('n')) y -= MIN_HEIGHT - height;
      height = MIN_HEIGHT;
    }

    win.setBounds({ x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) });
  }

  endResize(): void {
    if (this.resizeTimer) {
      clearInterval(this.resizeTimer);
      this.resizeTimer = null;
    }
    if (this.resizeState) {
      this.resizeState = null;
      const win = this.win;
      if (win && !win.isDestroyed()) this.persistBounds(win.getBounds());
    }
  }

  private persistBounds(bounds: Bounds): void {
    if (this.lastSaved && isSameBounds(this.lastSaved, bounds)) return;
    this.lastSaved = { ...bounds };
    this.onBoundsChange({ ...bounds });
  }

  /** Return to the default centred, bottom-anchored position and size. */
  resetPosition(settings: Settings): void {
    const win = this.win;
    if (!win || win.isDestroyed()) return;
    const bounds = defaultOverlayBounds(this.sizeOptions(settings), displaysInfo(), screen.getPrimaryDisplay().id);
    win.setBounds(bounds);
    this.persistBounds(bounds);
  }

  /** Re-validate after a monitor is added/removed or the resolution changes. */
  handleDisplayChange(): void {
    const win = this.win;
    if (!win || win.isDestroyed()) return;
    const clamped = clampToDisplays(win.getBounds(), displaysInfo());
    if (!isSameBounds(clamped, win.getBounds(), 0)) {
      win.setBounds(clamped);
      this.persistBounds(clamped);
    }
  }

  destroy(): void {
    this.stopDrag();
    this.endResize();
    if (this.win && !this.win.isDestroyed()) this.win.destroy();
    this.win = null;
  }
}

export class SettingsWindowController {
  private win: BrowserWindow | null = null;

  constructor(private readonly preload: string) {}

  get window(): BrowserWindow | null {
    return this.win;
  }

  open(): BrowserWindow {
    if (this.win && !this.win.isDestroyed()) {
      if (this.win.isMinimized()) this.win.restore();
      this.win.show();
      this.win.focus();
      return this.win;
    }

    const display = screen.getPrimaryDisplay();
    const width = Math.min(1040, display.workArea.width - 80);
    const height = Math.min(760, display.workArea.height - 80);

    const win = new BrowserWindow({
      width,
      height,
      minWidth: Math.min(880, display.workArea.width - 40),
      minHeight: Math.min(620, display.workArea.height - 40),
      show: false,
      frame: false,
      backgroundColor: '#0b1220',
      title: 'Shtomina — Settings',
      autoHideMenuBar: true,
      webPreferences: {
        preload: this.preload,
        sandbox: false,
        contextIsolation: true,
        nodeIntegration: false,
        spellcheck: false
      }
    });

    const hwnd = hwndOf(win);
    registerOwnWindow(hwnd);
    win.once('ready-to-show', () => win.show());
    win.on('closed', () => {
      unregisterOwnWindow(hwnd);
      this.win = null;
    });
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

    void loadRoute(win, 'settings');
    this.win = win;
    return win;
  }

  close(): void {
    if (this.win && !this.win.isDestroyed()) this.win.close();
  }

  isOpen(): boolean {
    return Boolean(this.win && !this.win.isDestroyed());
  }

  isFocused(): boolean {
    return Boolean(this.win && !this.win.isDestroyed() && this.win.isFocused());
  }
}
