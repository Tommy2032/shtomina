/**
 * Shtomina - main process.
 *
 * Responsibilities:
 *  - own the always-on-top, non-activating overlay window;
 *  - run the passive global keyboard hook and forward physical key events;
 *  - detect the active OS keyboard layout;
 *  - persist settings;
 *  - tray icon, global shortcut, single-instance handling.
 */

import {
  Notification,
  app,
  BrowserWindow,
  globalShortcut,
  ipcMain,
  Menu,
  nativeImage,
  powerMonitor,
  screen,
  Tray
} from 'electron';
import path from 'node:path';
import { IPC, type Diagnostics, type OverlayCommand, type ResizeEdge, type ShortcutResult } from '../shared/ipc';
import type { AppStatus, LayoutInfo, RawKeyEvent, Settings } from '../shared/types';
import { DEFAULT_SETTINGS } from '../shared/settings';
import { SettingsStore } from './settingsStore';
import { KeyboardHook } from './hook';
import { LayoutDetector } from './layoutDetector';
import { OverlayController, SettingsWindowController, displaysInfo } from './windows';
import { getWin32 } from './system';
import { defaultOverlayBounds } from './geometry';

const APP_ID = 'com.shtomina.app';
const FALLBACK_SHORTCUT = 'Control+Alt+K';
const CLICK_THROUGH_SHORTCUT = 'Control+Alt+L';

let store: SettingsStore;
let hook: KeyboardHook;
let detector: LayoutDetector;
let overlay: OverlayController;
let settingsWindow: SettingsWindowController;
let tray: Tray | null = null;
let trainingActive = false;
let prevSettings: Settings = { ...DEFAULT_SETTINGS };
let lastGoodShortcut = FALLBACK_SHORTCUT;
let shortcutRegistered = false;
let traySignature = '';
let clickThroughHintShown = false;

app.setAppUserModelId(APP_ID);

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */

function assetPath(name: string): string {
  return app.isPackaged
    ? path.join(process.resourcesPath, 'resources', name)
    : path.join(__dirname, '../../resources', name);
}

function broadcast(channel: string, payload: unknown): void {
  for (const win of BrowserWindow.getAllWindows()) {
    if (win.isDestroyed()) continue;
    win.webContents.send(channel, payload);
  }
}

function sendToOverlay(channel: string, payload: unknown): void {
  const win = overlay?.window;
  if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
}

function sendCommand(command: OverlayCommand): void {
  sendToOverlay(IPC.overlayCommand, command);
}

function permissionText(): string {
  if (process.platform === 'win32') {
    return 'No special permissions are required. The keyboard is observed with a passive low-level hook and no data leaves your computer.';
  }
  if (process.platform === 'darwin') {
    return 'macOS requires the Accessibility permission (System Settings → Privacy & Security → Accessibility) for global key monitoring. Without it, live visualization is limited to the Settings window.';
  }
  return 'On Linux, X11 allows global key monitoring. Wayland restricts it by design: the overlay still works, but live key visualization may be unavailable and the language must be switched manually.';
}

function buildStatus(): AppStatus {
  return {
    hook: hook.getStatus(),
    layoutDetector: detector.getStatus(),
    platform: process.platform,
    version: app.getVersion(),
    permissions: permissionText()
  };
}

function notify(title: string, body: string): void {
  try {
    if (Notification.isSupported()) new Notification({ title, body, silent: true }).show();
  } catch {
    /* notifications are a nicety, never fatal */
  }
}

/* ------------------------------------------------------------------ */
/* shortcuts                                                           */
/* ------------------------------------------------------------------ */

function registerShortcut(accelerator: string): ShortcutResult {
  try {
    globalShortcut.unregisterAll();
  } catch {
    /* ignore */
  }
  shortcutRegistered = false;
  if (!accelerator) return { ok: false, error: 'Shortcut is empty.' };
  try {
    const ok = globalShortcut.register(accelerator, () => overlay.toggle());
    if (!ok) {
      return { ok: false, error: `"${accelerator}" is already used by another application.` };
    }
    shortcutRegistered = true;
    lastGoodShortcut = accelerator;
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
  try {
    globalShortcut.register(CLICK_THROUGH_SHORTCUT, () => {
      store.update({ clickThrough: !store.get().clickThrough });
    });
  } catch {
    /* optional shortcut */
  }
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* settings application                                                */
/* ------------------------------------------------------------------ */

function handleStartAtLogin(next: Settings, prev: Settings): void {
  if (next.startAtLogin === prev.startAtLogin) return;
  if (!app.isPackaged) return; // avoid registering electron.exe during development
  try {
    app.setLoginItemSettings({ openAtLogin: next.startAtLogin, path: process.execPath });
  } catch (err) {
    console.error('[app] failed to update login item', err);
  }
}

function handleDetector(next: Settings, prev: Settings): void {
  if (next.autoDetectLayout && !prev.autoDetectLayout) detector.start();
  if (!next.autoDetectLayout && prev.autoDetectLayout) detector.stop();
}

function applySettings(next: Settings, prev: Settings): void {
  overlay?.applySettings(next, prev);
  handleStartAtLogin(next, prev);
  handleDetector(next, prev);
  if (next.globalShortcut !== prev.globalShortcut) {
    const result = registerShortcut(next.globalShortcut);
    if (!result.ok && result.error) {
      const ru = next.language === 'ru';
      notify(ru ? 'Сочетание клавиш недоступно' : 'Shortcut unavailable', result.error);
    }
  }
  broadcast(IPC.settingsChanged, next);
  rebuildTray();
}

function rebuildTray(): void {
  if (!tray) return;
  const s = store.get();
  const ru = s.language === 'ru';
  const signature = JSON.stringify({
    mode: s.vizMode,
    lang: s.language,
    auto: s.autoDetectLayout,
    click: s.clickThrough,
    top: s.alwaysOnTop,
    login: s.startAtLogin,
    visible: overlay.isVisible()
  });
  if (signature === traySignature) return;
  traySignature = signature;

  const template: Electron.MenuItemConstructorOptions[] = [
    {
      label: overlay.isVisible()
        ? ru
          ? 'Скрыть клавиатуру'
          : 'Hide keyboard'
        : ru
          ? 'Показать клавиатуру'
          : 'Show keyboard',
      accelerator: s.globalShortcut,
      click: () => overlay.toggle()
    },
    { type: 'separator' },
    {
      label: ru ? 'Тренировка' : 'Training',
      submenu: [
        {
          label: ru ? 'Начать / перезапустить' : 'Start / restart session',
          click: () => sendCommand({ type: 'training:start' })
        },
        { label: ru ? 'Остановить' : 'Stop session', click: () => sendCommand({ type: 'training:stop' }) }
      ]
    },
    {
      label: ru ? 'Режим отображения' : 'Visualization mode',
      submenu: [
        {
          label: ru ? 'Подсказка пальцев' : 'Finger guidance',
          type: 'radio',
          checked: s.vizMode === 'guidance',
          click: () => store.update({ vizMode: 'guidance' })
        },
        {
          label: ru ? 'Живая клавиатура' : 'Live keyboard',
          type: 'radio',
          checked: s.vizMode === 'live',
          click: () => store.update({ vizMode: 'live' })
        },
        {
          label: ru ? 'Тренировка' : 'Training',
          type: 'radio',
          checked: s.vizMode === 'training',
          click: () => store.update({ vizMode: 'training' })
        },
        {
          label: ru ? 'Комбинированный (по умолчанию)' : 'Combined (default)',
          type: 'radio',
          checked: s.vizMode === 'combined',
          click: () => store.update({ vizMode: 'combined' })
        },
        {
          label: ru ? 'Минимальный' : 'Minimal',
          type: 'radio',
          checked: s.vizMode === 'minimal',
          click: () => store.update({ vizMode: 'minimal' })
        }
      ]
    },
    {
      label: ru ? 'Язык' : 'Language',
      submenu: [
        {
          label: 'English — QWERTY',
          type: 'radio',
          checked: s.language === 'en',
          click: () => store.update({ language: 'en' })
        },
        {
          label: 'Русский — ЙЦУКЕН',
          type: 'radio',
          checked: s.language === 'ru',
          click: () => store.update({ language: 'ru' })
        },
        { type: 'separator' },
        {
          label: ru ? 'Следить за раскладкой ОС' : 'Follow OS layout',
          type: 'checkbox',
          checked: s.autoDetectLayout,
          click: () => store.update({ autoDetectLayout: !s.autoDetectLayout })
        }
      ]
    },
    { type: 'separator' },
    {
      label: ru ? 'Сквозные клики' : 'Click-through mode',
      type: 'checkbox',
      checked: s.clickThrough,
      click: () => store.update({ clickThrough: !s.clickThrough })
    },
    {
      label: ru ? 'Поверх всех окон' : 'Always on top',
      type: 'checkbox',
      checked: s.alwaysOnTop,
      click: () => store.update({ alwaysOnTop: !s.alwaysOnTop })
    },
    {
      label: ru ? 'Запускать с Windows' : 'Start with Windows',
      type: 'checkbox',
      checked: s.startAtLogin,
      click: () => store.update({ startAtLogin: !s.startAtLogin })
    },
    { type: 'separator' },
    { label: ru ? 'Настройки…' : 'Settings…', click: () => settingsWindow.open() },
    { label: ru ? 'Выйти из Shtomina' : 'Quit Shtomina', click: () => requestQuit() }
  ];

  tray.setContextMenu(Menu.buildFromTemplate(template));
  tray.setToolTip('Shtomina');
}

function createTray(): void {
  try {
    const icon = nativeImage.createFromPath(assetPath('tray.png'));
    tray = new Tray(icon.isEmpty() ? nativeImage.createEmpty() : icon);
    tray.setToolTip('Shtomina');
    tray.on('click', () => overlay.toggle());
    tray.on('double-click', () => settingsWindow.open());
    rebuildTray();
  } catch (err) {
    console.error('[app] tray creation failed', err);
    tray = null;
  }
}

/* ------------------------------------------------------------------ */
/* IPC                                                                 */
/* ------------------------------------------------------------------ */

function registerIpc(): void {
  ipcMain.handle(IPC.settingsGet, () => store.get());

  ipcMain.handle(IPC.settingsSet, (_event, patch: Partial<Settings>) => {
    const next = store.update(patch);
    if (next.clickThrough && !clickThroughHintShown) {
      clickThroughHintShown = true;
      const ru = next.language === 'ru';
      notify(
        ru ? 'Сквозные клики включены' : 'Click-through enabled',
        ru
          ? `Клики проходят в окно под клавиатурой. Нажмите ${CLICK_THROUGH_SHORTCUT} или выберите пункт в трее, чтобы выключить.`
          : `Clicks pass to the app underneath. Press ${CLICK_THROUGH_SHORTCUT} or use the tray menu to turn it off.`
      );
    }
    return next;
  });

  ipcMain.handle(IPC.settingsReset, () => {
    const next = store.reset();
    const bounds = defaultOverlayBounds(next, displaysInfo(), screen.getPrimaryDisplay().id);
    store.update({ overlayBounds: bounds });
    const win = overlay.window;
    if (win && !win.isDestroyed()) win.setBounds(bounds);
    return store.get();
  });

  ipcMain.handle(IPC.statusGet, () => buildStatus());

  ipcMain.handle(IPC.diagnostics, (): Diagnostics => {
    return {
      platform: process.platform,
      arch: process.arch,
      versions: {
        app: app.getVersion(),
        electron: process.versions.electron,
        chrome: process.versions.chrome,
        node: process.versions.node
      },
      settingsPath: store.getFilePath(),
      hook: hook.getStatus(),
      layoutDetector: detector.getStatus(),
      unknownKeys: hook.getUnknownCount(),
      shortcut: { accelerator: store.get().globalShortcut, registered: shortcutRegistered },
      displays: screen.getAllDisplays().map((d) => ({
        id: d.id,
        bounds: d.workArea,
        primary: d.id === screen.getPrimaryDisplay().id
      })),
      overlayBounds: overlay.window && !overlay.window.isDestroyed() ? overlay.window.getBounds() : null,
      privacy:
        'Key events are translated to physical key ids in memory and never stored, logged or transmitted. No typed text is ever captured.'
    };
  });

  ipcMain.handle(IPC.shortcutSet, (_event, accelerator: string): ShortcutResult => {
    const trimmed = String(accelerator ?? '').trim();
    if (!trimmed) return { ok: false, error: 'Shortcut is empty.' };
    const result = registerShortcut(trimmed);
    if (result.ok) {
      store.update({ globalShortcut: trimmed });
    } else {
      registerShortcut(lastGoodShortcut);
    }
    return result;
  });

  ipcMain.on(IPC.overlayHide, () => overlay.hide());
  ipcMain.on(IPC.overlayShow, () => overlay.show());
  ipcMain.on(IPC.overlayToggle, () => overlay.toggle());
  ipcMain.on(IPC.settingsOpen, () => settingsWindow.open());
  ipcMain.on(IPC.appQuit, () => requestQuit());
  ipcMain.on(IPC.appNotify, (_event, payload: { title: string; body: string }) => {
    if (payload && typeof payload.title === 'string') notify(payload.title, String(payload.body ?? ''));
  });
  ipcMain.on(IPC.overlayDragStart, () => overlay.beginDrag());
  ipcMain.on(IPC.overlayDragEnd, () => overlay.endDrag());
  ipcMain.on(IPC.overlayResizeStart, (_event, edge: ResizeEdge) => overlay.beginResize(edge));
  ipcMain.on(IPC.overlayResizeEnd, () => overlay.endResize());

  ipcMain.on(IPC.overlayCommandSend, (_event, command: OverlayCommand) => {
    sendCommand(command);
  });

  ipcMain.handle(IPC.trainingStateGet, () => trainingActive);

  ipcMain.on(IPC.trainingState, (_event, active: boolean) => {
    trainingActive = Boolean(active);
    overlay?.setTrainingActive(trainingActive);
    broadcast(IPC.trainingState, trainingActive);
  });

  ipcMain.on(IPC.windowControl, (event, action: 'minimize' | 'maximize' | 'close') => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win) return;
    if (action === 'minimize') {
      // "Minimise to tray" hides the window entirely; the tray icon reopens it.
      if (store.get().minimizeToTray && win === settingsWindow.window) win.hide();
      else win.minimize();
    } else if (action === 'maximize') {
      if (win.isMaximized()) win.unmaximize();
      else win.maximize();
    } else win.close();
  });

  ipcMain.on(IPC.rendererReady, (event) => {
    event.sender.send(IPC.settingsChanged, store.get());
    event.sender.send(IPC.statusChanged, buildStatus());
    event.sender.send(IPC.trainingState, trainingActive);
  });
}

/* ------------------------------------------------------------------ */
/* lifecycle                                                           */
/* ------------------------------------------------------------------ */

function requestQuit(): void {
  app.quit();
}

function bootstrap(): void {
  const preload = path.join(__dirname, '../preload/index.js');

  store = new SettingsStore();
  prevSettings = store.load();

  hook = new KeyboardHook(() => getWin32()?.getCapsLock() ?? false);
  detector = new LayoutDetector((info: LayoutInfo) => {
    broadcast(IPC.layoutChanged, info);
    if (store.get().autoDetectLayout && store.get().language !== info.lang) {
      store.update({ language: info.lang });
    }
  });
  settingsWindow = new SettingsWindowController(preload);
  overlay = new OverlayController(preload, store.get(), (bounds) => {
    store.update({ overlayBounds: bounds });
  });

  overlay.create();
  if (store.get().showOnStartup) overlay.show();

  const hookStatus = hook.start();
  if (!hookStatus.running) {
    console.error('[app] global keyboard hook unavailable:', hookStatus.error);
  }
  hook.onEvent((event: RawKeyEvent) => {
    broadcast(IPC.keyEvent, { ...event, ownUiFocused: settingsWindow.isFocused() });
  });

  if (store.get().autoDetectLayout) detector.start();

  const shortcut = registerShortcut(store.get().globalShortcut);
  if (!shortcut.ok) {
    const fallback = registerShortcut(FALLBACK_SHORTCUT);
    const ru = store.get().language === 'ru';
    if (fallback.ok) {
      const previous = store.get().globalShortcut;
      store.update({ globalShortcut: FALLBACK_SHORTCUT });
      notify(
        ru ? 'Горячая клавиша изменена' : 'Shortcut changed',
        ru
          ? `Сочетание «${previous}» недоступно, используется ${FALLBACK_SHORTCUT}.`
          : `"${previous}" was unavailable, using ${FALLBACK_SHORTCUT}.`
      );
    } else if (shortcut.error) {
      notify(ru ? 'Сочетание клавиш недоступно' : 'Shortcut unavailable', shortcut.error);
    }
  }

  store.onChange((next) => {
    const prev = prevSettings;
    prevSettings = next;
    applySettings(next, prev);
  });

  createTray();
  registerIpc();

  screen.on('display-added', () => overlay.handleDisplayChange());
  screen.on('display-removed', () => overlay.handleDisplayChange());
  screen.on('display-metrics-changed', () => overlay.handleDisplayChange());

  powerMonitor.on('resume', () => {
    hook.restart();
    if (store.get().autoDetectLayout) detector.start();
    overlay.handleDisplayChange();
  });
  powerMonitor.on('unlock-screen', () => {
    if (!hook.getStatus().running) hook.restart();
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    overlay?.show();
    settingsWindow?.open();
  });

  app.whenReady().then(() => {
    bootstrap();
  });

  app.on('window-all-closed', () => {
    // Tray application: keep running when every window is hidden/closed.
  });

  app.on('activate', () => overlay?.show());

  app.on('before-quit', () => {
    try {
      store?.flush();
    } catch {
      /* ignore */
    }
    try {
      hook?.stop();
    } catch {
      /* ignore */
    }
    try {
      detector?.stop();
    } catch {
      /* ignore */
    }
    try {
      globalShortcut.unregisterAll();
    } catch {
      /* ignore */
    }
    try {
      overlay?.destroy();
    } catch {
      /* ignore */
    }
    try {
      settingsWindow?.close();
    } catch {
      /* ignore */
    }
    tray?.destroy();
    tray = null;
  });
}
