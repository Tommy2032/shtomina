/**
 * Settings schema, defaults, validation and (de)serialisation.
 *
 * Everything here is pure so the persistence layer can be unit-tested without
 * Electron. The main process only adds file IO on top.
 */

import { FINGERS } from './fingers';
import type {
  AnimationSpeed,
  Density,
  Difficulty,
  ExerciseCategory,
  FingerId,
  Lang,
  PaletteId,
  Settings,
  ThemeMode,
  VizMode
} from './types';

export const SETTINGS_VERSION = 1;

export const CUSTOM_TEXT_DEFAULT_EN =
  'The quick brown fox jumps over the lazy dog. Pack my box with five dozen liquor jugs. ' +
  'How vexingly quick daft zebras jump! Sphinx of black quartz, judge my vow.';

export const CUSTOM_TEXT_DEFAULT_RU =
  'Съешь же ещё этих мягких французских булок, да выпей чаю. ' +
  'В чащах юга жил бы цитрус? Да, но фальшивый экземпляр! ' +
  'Широкая электрификация южных губерний даст мощный толчок подъёму сельского хозяйства.';

export const DEFAULT_SETTINGS: Settings = {
  version: SETTINGS_VERSION,
  theme: 'dark',
  language: 'en',
  autoDetectLayout: true,
  vizMode: 'combined',
  density: 'full',
  transparency: 0.94,
  scale: 1,
  animationSpeed: 'normal',
  animationIntensity: 0.7,
  palette: 'classic',
  customFingerColors: null,
  highlightHomeRow: true,
  showFingerLabels: false,
  showKeyLabels: true,
  showFunctionKeys: true,
  showNavCluster: true,
  showNumpad: true,
  showLegend: true,
  showToolbar: true,
  showTrainingPanel: true,
  blur: true,
  alwaysOnTop: true,
  clickThrough: false,
  minimizeToTray: true,
  startAtLogin: false,
  showOnStartup: true,
  globalShortcut: 'Control+Alt+K',
  difficulty: 'beginner',
  trainingLanguage: 'en',
  trainingCategory: 'home',
  customTextEn: CUSTOM_TEXT_DEFAULT_EN,
  customTextRu: CUSTOM_TEXT_DEFAULT_RU,
  overlayBounds: null,
  onboardingDone: false
};

const THEMES: ThemeMode[] = ['dark', 'light', 'system'];
const LANGS: Lang[] = ['en', 'ru'];
const VIZ_MODES: VizMode[] = ['guidance', 'live', 'training', 'combined', 'minimal'];
const DENSITIES: Density[] = ['compact', 'full'];
const SPEEDS: AnimationSpeed[] = ['slow', 'normal', 'fast'];
const PALETTES: PaletteId[] = ['classic', 'vivid', 'pastel', 'custom'];
const DIFFICULTIES: Difficulty[] = ['beginner', 'intermediate', 'advanced'];
const CATEGORIES: ExerciseCategory[] = [
  'home',
  'upper',
  'lower',
  'numbers',
  'punctuation',
  'full',
  'fingers',
  'custom'
];

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function num(value: unknown, fallback: number, min: number, max: number): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

function text(value: unknown, fallback: string, maxLength = 8000): string {
  if (typeof value !== 'string') return fallback;
  return value.slice(0, maxLength);
}

const HEX = /^#[0-9a-f]{6}$/i;

export function sanitizeColors(
  value: unknown,
  fallback: Record<FingerId, string> | null
): Record<FingerId, string> | null {
  if (value === null || value === undefined) return fallback;
  if (typeof value !== 'object') return fallback;
  const source = value as Record<string, unknown>;
  const out = {} as Record<FingerId, string>;
  for (const finger of FINGERS) {
    const raw = source[finger.id];
    const fromFallback = fallback?.[finger.id] ?? '#94a3b8';
    out[finger.id] = typeof raw === 'string' && HEX.test(raw) ? raw : fromFallback;
  }
  return out;
}

export function sanitizeBounds(value: unknown): Settings['overlayBounds'] {
  if (!value || typeof value !== 'object') return null;
  const b = value as Record<string, unknown>;
  const x = Number(b.x);
  const y = Number(b.y);
  const width = Number(b.width);
  const height = Number(b.height);
  if (![x, y, width, height].every(Number.isFinite)) return null;
  return {
    x: Math.round(x),
    y: Math.round(y),
    width: Math.round(Math.min(6000, Math.max(320, width))),
    height: Math.round(Math.min(4000, Math.max(140, height)))
  };
}

/** Coerce arbitrary parsed JSON into a fully valid Settings object. */
export function sanitizeSettings(input: unknown): Settings {
  const raw = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const d = DEFAULT_SETTINGS;
  return {
    version: SETTINGS_VERSION,
    theme: oneOf(raw.theme, THEMES, d.theme),
    language: oneOf(raw.language, LANGS, d.language),
    autoDetectLayout: bool(raw.autoDetectLayout, d.autoDetectLayout),
    vizMode: oneOf(raw.vizMode, VIZ_MODES, d.vizMode),
    density: oneOf(raw.density, DENSITIES, d.density),
    transparency: num(raw.transparency, d.transparency, 0.35, 1),
    scale: num(raw.scale, d.scale, 0.6, 2),
    animationSpeed: oneOf(raw.animationSpeed, SPEEDS, d.animationSpeed),
    animationIntensity: num(raw.animationIntensity, d.animationIntensity, 0, 1),
    palette: oneOf(raw.palette, PALETTES, d.palette),
    customFingerColors: sanitizeColors(raw.customFingerColors, d.customFingerColors),
    highlightHomeRow: bool(raw.highlightHomeRow, d.highlightHomeRow),
    showFingerLabels: bool(raw.showFingerLabels, d.showFingerLabels),
    showKeyLabels: bool(raw.showKeyLabels, d.showKeyLabels),
    showFunctionKeys: bool(raw.showFunctionKeys, d.showFunctionKeys),
    showNavCluster: bool(raw.showNavCluster, d.showNavCluster),
    showNumpad: bool(raw.showNumpad, d.showNumpad),
    showLegend: bool(raw.showLegend, d.showLegend),
    showToolbar: bool(raw.showToolbar, d.showToolbar),
    showTrainingPanel: bool(raw.showTrainingPanel, d.showTrainingPanel),
    blur: bool(raw.blur, d.blur),
    alwaysOnTop: bool(raw.alwaysOnTop, d.alwaysOnTop),
    clickThrough: bool(raw.clickThrough, d.clickThrough),
    minimizeToTray: bool(raw.minimizeToTray, d.minimizeToTray),
    startAtLogin: bool(raw.startAtLogin, d.startAtLogin),
    showOnStartup: bool(raw.showOnStartup, d.showOnStartup),
    globalShortcut: text(raw.globalShortcut, d.globalShortcut, 64).trim() || d.globalShortcut,
    difficulty: oneOf(raw.difficulty, DIFFICULTIES, d.difficulty),
    trainingLanguage: oneOf(raw.trainingLanguage, LANGS, d.trainingLanguage),
    trainingCategory: oneOf(raw.trainingCategory, CATEGORIES, d.trainingCategory),
    customTextEn: text(raw.customTextEn, d.customTextEn),
    customTextRu: text(raw.customTextRu, d.customTextRu),
    overlayBounds: sanitizeBounds(raw.overlayBounds),
    onboardingDone: bool(raw.onboardingDone, d.onboardingDone)
  };
}

/**
 * Apply a partial update. Nested objects (custom colours, overlay bounds) are
 * merged rather than replaced so that a patch cannot accidentally drop fields.
 */
export function mergeSettings(base: Settings, patch: Partial<Settings>): Settings {
  const merged: Record<string, unknown> = { ...base, ...patch };
  if (patch.customFingerColors !== undefined) {
    merged.customFingerColors =
      patch.customFingerColors === null
        ? null
        : sanitizeColors(patch.customFingerColors, base.customFingerColors);
  }
  return sanitizeSettings(merged);
}

/** Parse a settings file, tolerating corruption and older versions. */
export function parseSettings(textContent: string): { settings: Settings; recovered: boolean } {
  try {
    const parsed = JSON.parse(textContent);
    const settings = sanitizeSettings(parsed);
    return { settings, recovered: false };
  } catch {
    return { settings: { ...DEFAULT_SETTINGS }, recovered: true };
  }
}

export function serializeSettings(settings: Settings): string {
  return `${JSON.stringify(sanitizeSettings(settings), null, 2)}\n`;
}

/** Very small accelerator sanity check (Electron does the real validation). */
export function looksLikeAccelerator(value: string): boolean {
  if (!value || value.length > 64) return false;
  const parts = value.split('+').map((p) => p.trim());
  if (parts.some((p) => p.length === 0)) return false;
  return parts.length >= 2;
}
