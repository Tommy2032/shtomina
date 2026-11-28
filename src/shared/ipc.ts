/** IPC channel names and the typed bridge contract. */

import type {
  AppStatus,
  Difficulty,
  ExerciseCategory,
  FingerId,
  Lang,
  LayoutInfo,
  OverlayBounds,
  RawKeyEvent,
  Settings
} from './types';

export const IPC = {
  settingsGet: 'settings:get',
  settingsSet: 'settings:set',
  settingsReset: 'settings:reset',
  settingsChanged: 'settings:changed',
  statusGet: 'status:get',
  statusChanged: 'status:changed',
  diagnostics: 'app:diagnostics',
  keyEvent: 'hook:event',
  layoutChanged: 'layout:changed',
  overlayHide: 'overlay:hide',
  overlayShow: 'overlay:show',
  overlayToggle: 'overlay:toggle',
  overlayDragStart: 'overlay:drag-start',
  overlayDragEnd: 'overlay:drag-end',
  overlayResizeStart: 'overlay:resize-start',
  overlayResizeEnd: 'overlay:resize-end',
  overlayCommand: 'overlay:command',
  overlayCommandSend: 'overlay:command-send',
  trainingState: 'training:state',
  trainingStateGet: 'training:state-get',
  settingsOpen: 'settings:open',
  windowControl: 'window:control',
  appQuit: 'app:quit',
  appNotify: 'app:notify',
  shortcutSet: 'shortcut:set',
  rendererReady: 'app:renderer-ready'
} as const;

export type ResizeEdge = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

export interface TrainingCommandOptions {
  lang?: Lang;
  category?: ExerciseCategory;
  difficulty?: Difficulty;
  finger?: FingerId | null;
}

export type OverlayCommand =
  | { type: 'training:start'; options?: TrainingCommandOptions }
  | { type: 'training:stop' }
  | { type: 'training:restart' }
  | { type: 'mode:next' }
  | { type: 'legend:toggle' };

export interface ShortcutResult {
  ok: boolean;
  error?: string;
}

export interface Diagnostics {
  platform: string;
  arch: string;
  versions: { app: string; electron: string; chrome: string; node: string };
  settingsPath: string;
  hook: AppStatus['hook'];
  layoutDetector: AppStatus['layoutDetector'];
  unknownKeys: number;
  shortcut: { accelerator: string; registered: boolean };
  displays: Array<{ id: number; bounds: OverlayBounds; primary: boolean }>;
  overlayBounds: OverlayBounds | null;
  privacy: string;
}

export interface DesktopApi {
  platform: string;
  getSettings(): Promise<Settings>;
  setSettings(patch: Partial<Settings>): Promise<Settings>;
  resetSettings(): Promise<Settings>;
  getStatus(): Promise<AppStatus>;
  getDiagnostics(): Promise<Diagnostics>;
  setShortcut(accelerator: string): Promise<ShortcutResult>;
  hideOverlay(): void;
  showOverlay(): void;
  toggleOverlay(): void;
  openSettings(): void;
  quit(): void;
  notify(payload: { title: string; body: string }): void;
  beginDrag(): void;
  endDrag(): void;
  beginResize(edge: ResizeEdge): void;
  endResize(): void;
  windowControl(action: 'minimize' | 'maximize' | 'close'): void;
  commandOverlay(command: OverlayCommand): void;
  reportTrainingState(active: boolean): void;
  getTrainingState(): Promise<boolean>;
  onTrainingState(cb: (active: boolean) => void): () => void;
  onSettings(cb: (settings: Settings) => void): () => void;
  onKeyEvent(cb: (event: RawKeyEvent) => void): () => void;
  onLayout(cb: (info: LayoutInfo) => void): () => void;
  onStatus(cb: (status: AppStatus) => void): () => void;
  onCommand(cb: (command: OverlayCommand) => void): () => void;
  setLanguage(lang: Lang): void;
}
