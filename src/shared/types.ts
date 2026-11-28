/**
 * Shared types used by the main process, the preload bridge and the renderer.
 * This module must stay free of Node/Electron/browser imports so it can be
 * unit-tested in a plain Node environment.
 */

export type Lang = 'en' | 'ru';

export type FingerId = 'lp' | 'lr' | 'lm' | 'li' | 'ri' | 'rm' | 'rr' | 'rp' | 'thumb';

export type Hand = 'left' | 'right' | 'both';

export type VizMode = 'guidance' | 'live' | 'training' | 'combined' | 'minimal';

export type ThemeMode = 'dark' | 'light' | 'system';

export type Difficulty = 'beginner' | 'intermediate' | 'advanced';

export type Density = 'compact' | 'full';

export type PaletteId = 'classic' | 'vivid' | 'pastel' | 'custom';

export type ExerciseCategory =
  | 'home'
  | 'upper'
  | 'lower'
  | 'numbers'
  | 'punctuation'
  | 'full'
  | 'fingers'
  | 'custom';

export type KeyKind = 'char' | 'mod' | 'space' | 'func' | 'nav' | 'num' | 'esc';

/** A single physical key on the rendered keyboard. */
export interface KeyDef {
  /** Stable, layout independent physical identifier (KeyboardEvent.code style). */
  code: string;
  /** Width in keyboard units (1u = one standard alpha key). */
  units: number;
  kind: KeyKind;
  /** Fixed label for non-character keys. */
  label?: string;
}

export interface Spacer {
  spacer: number;
}

export type RowItem = KeyDef | Spacer;

export interface KeyRow {
  id: string;
  items: RowItem[];
}

export interface GridKey extends KeyDef {
  col: number;
  row: number;
  colSpan?: number;
  rowSpan?: number;
}

export function isSpacer(item: RowItem): item is Spacer {
  return (item as Spacer).spacer !== undefined;
}

/** Event pushed from the native hook to the UI. Contains no text. */
export interface RawKeyEvent {
  type: 'keydown' | 'keyup';
  /** Resolved physical key id, or null when the key is not on our map. */
  code: string | null;
  /** Native keycode (diagnostics only). */
  keycode: number;
  /** Monotonic timestamp (ms). */
  time: number;
  /** True for OS auto-repeat events. */
  repeat: boolean;
  shift: boolean;
  ctrl: boolean;
  alt: boolean;
  meta: boolean;
  altGr: boolean;
  caps: boolean;
  /** True when one of our own (focusable) windows has the OS focus. */
  ownUiFocused?: boolean;
}

export interface LayoutInfo {
  lang: Lang;
  /** Where the information came from. */
  source: 'os' | 'manual' | 'fallback';
  /** Raw OS identifier, e.g. "0x0419" on Windows. */
  detail?: string;
}

export interface HookStatus {
  running: boolean;
  backend: 'uiohook' | 'window-fallback' | 'none';
  error?: string;
}

export interface LayoutDetectorStatus {
  available: boolean;
  backend: 'win32' | 'powershell' | 'none';
  error?: string;
  lastLang?: Lang;
}

export interface AppStatus {
  hook: HookStatus;
  layoutDetector: LayoutDetectorStatus;
  platform: string;
  version: string;
  permissions: string;
}

export interface OverlayBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type AnimationSpeed = 'slow' | 'normal' | 'fast';

export interface Settings {
  version: number;
  theme: ThemeMode;
  language: Lang;
  autoDetectLayout: boolean;
  vizMode: VizMode;
  density: Density;
  transparency: number; // 0.35 .. 1
  scale: number; // 0.6 .. 2
  animationSpeed: AnimationSpeed;
  animationIntensity: number; // 0 .. 1
  palette: PaletteId;
  customFingerColors: Record<FingerId, string> | null;
  highlightHomeRow: boolean;
  showFingerLabels: boolean;
  showKeyLabels: boolean;
  showFunctionKeys: boolean;
  showNavCluster: boolean;
  showNumpad: boolean;
  showLegend: boolean;
  showToolbar: boolean;
  showTrainingPanel: boolean;
  blur: boolean;
  alwaysOnTop: boolean;
  clickThrough: boolean;
  minimizeToTray: boolean;
  startAtLogin: boolean;
  showOnStartup: boolean;
  globalShortcut: string;
  difficulty: Difficulty;
  trainingLanguage: Lang;
  trainingCategory: ExerciseCategory;
  customTextEn: string;
  customTextRu: string;
  overlayBounds: OverlayBounds | null;
  /** Set once the welcome tip has been dismissed. */
  onboardingDone: boolean;
}

export interface TrainingStats {
  wpm: number;
  accuracy: number;
  progress: number;
  elapsedMs: number;
  correct: number;
  errors: number;
  typed: number;
}
