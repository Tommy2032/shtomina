/**
 * Ten-finger touch typing assignment.
 *
 * Assignments are keyed by *physical* key id, so the colour of a key never
 * changes when the user switches between QWERTY and ЙЦУКЕН.
 */

import { ALL_KEYS } from './layouts';
import type { FingerId, Hand, Lang, PaletteId } from './types';

export interface FingerMeta {
  id: FingerId;
  hand: Hand;
  nameEn: string;
  nameRu: string;
  short: string;
  order: number;
}

export const FINGERS: readonly FingerMeta[] = [
  { id: 'lp', hand: 'left', nameEn: 'Left pinky', nameRu: 'Левый мизинец', short: 'LP', order: 0 },
  { id: 'lr', hand: 'left', nameEn: 'Left ring', nameRu: 'Левый безымянный', short: 'LR', order: 1 },
  { id: 'lm', hand: 'left', nameEn: 'Left middle', nameRu: 'Левый средний', short: 'LM', order: 2 },
  { id: 'li', hand: 'left', nameEn: 'Left index', nameRu: 'Левый указательный', short: 'LI', order: 3 },
  { id: 'ri', hand: 'right', nameEn: 'Right index', nameRu: 'Правый указательный', short: 'RI', order: 4 },
  { id: 'rm', hand: 'right', nameEn: 'Right middle', nameRu: 'Правый средний', short: 'RM', order: 5 },
  { id: 'rr', hand: 'right', nameEn: 'Right ring', nameRu: 'Правый безымянный', short: 'RR', order: 6 },
  { id: 'rp', hand: 'right', nameEn: 'Right pinky', nameRu: 'Правый мизинец', short: 'RP', order: 7 },
  { id: 'thumb', hand: 'both', nameEn: 'Thumbs', nameRu: 'Большие пальцы', short: 'TH', order: 8 }
] as const;

export const FINGER_BY_ID: Readonly<Record<FingerId, FingerMeta>> = Object.fromEntries(
  FINGERS.map((f) => [f.id, f])
) as Record<FingerId, FingerMeta>;

/** Standard colour coding from the specification. */
export const PALETTES: Readonly<Record<Exclude<PaletteId, 'custom'>, Record<FingerId, string>>> = {
  classic: {
    lp: '#ef4444',
    lr: '#f97316',
    lm: '#eab308',
    li: '#22c55e',
    ri: '#06b6d4',
    rm: '#3b82f6',
    rr: '#a855f7',
    rp: '#ec4899',
    thumb: '#cbd5e1'
  },
  vivid: {
    lp: '#ff2d55',
    lr: '#ff9f0a',
    lm: '#ffd60a',
    li: '#30d158',
    ri: '#40e0d0',
    rm: '#0a84ff',
    rr: '#bf5af2',
    rp: '#ff375f',
    thumb: '#e2e8f0'
  },
  pastel: {
    lp: '#f28b82',
    lr: '#fbbc78',
    lm: '#f2e08a',
    li: '#9ad8a5',
    ri: '#8fd6dd',
    rm: '#9bb7f0',
    rr: '#c3a6e8',
    rp: '#f0a6cf',
    thumb: '#dfe6ee'
  }
};

export const FINGER_CODES: Readonly<Record<FingerId, readonly string[]>> = {
  lp: [
    'Escape',
    'Backquote',
    'Digit1',
    'KeyQ',
    'KeyA',
    'KeyZ',
    'Tab',
    'CapsLock',
    'ShiftLeft',
    'ControlLeft',
    'MetaLeft',
    'F1'
  ],
  lr: ['Digit2', 'KeyW', 'KeyS', 'KeyX', 'F2'],
  lm: ['Digit3', 'KeyE', 'KeyD', 'KeyC', 'F3'],
  li: ['Digit4', 'Digit5', 'KeyR', 'KeyT', 'KeyF', 'KeyG', 'KeyV', 'KeyB', 'F4', 'F5'],
  ri: [
    'Digit6',
    'Digit7',
    'KeyY',
    'KeyU',
    'KeyH',
    'KeyJ',
    'KeyN',
    'KeyM',
    'F6',
    'F7',
    'Insert',
    'Home',
    'PageUp',
    'Delete',
    'ArrowLeft',
    'ArrowRight',
    'Numpad7',
    'Numpad4',
    'Numpad1'
  ],
  rm: ['Digit8', 'KeyI', 'KeyK', 'Comma', 'F8', 'End', 'PageDown', 'ArrowUp', 'ArrowDown', 'Numpad8', 'Numpad5', 'Numpad2'],
  rr: ['Digit9', 'KeyO', 'KeyL', 'Period', 'F9', 'Numpad9', 'Numpad6', 'Numpad3', 'NumpadMultiply', 'NumpadDecimal'],
  rp: [
    'Digit0',
    'Minus',
    'Equal',
    'KeyP',
    'BracketLeft',
    'BracketRight',
    'Backslash',
    'Semicolon',
    'Quote',
    'Slash',
    'Backspace',
    'Enter',
    'ShiftRight',
    'ControlRight',
    'MetaRight',
    'ContextMenu',
    'F10',
    'F11',
    'F12',
    'PrintScreen',
    'ScrollLock',
    'Pause',
    'NumLock',
    'NumpadDivide',
    'NumpadSubtract',
    'NumpadAdd',
    'NumpadEnter'
  ],
  thumb: ['Space', 'AltLeft', 'AltRight', 'Numpad0']
};

export const CODE_TO_FINGER: Readonly<Record<string, FingerId>> = (() => {
  const out: Record<string, FingerId> = {};
  for (const finger of FINGERS) {
    for (const code of FINGER_CODES[finger.id]) out[code] = finger.id;
  }
  return out;
})();

export function fingerForCode(code: string): FingerId | null {
  return CODE_TO_FINGER[code] ?? null;
}

export function fingerLabel(finger: FingerId, lang: Lang): string {
  const meta = FINGER_BY_ID[finger];
  return lang === 'ru' ? meta.nameRu : meta.nameEn;
}

export function paletteColors(
  palette: PaletteId,
  custom: Record<FingerId, string> | null
): Record<FingerId, string> {
  if (palette === 'custom' && custom) return { ...custom };
  if (palette === 'custom') return { ...PALETTES.classic };
  return { ...PALETTES[palette] };
}

/** Keys that do not have a ten-finger assignment (used by validation tests). */
export function unassignedKeys(): string[] {
  return ALL_KEYS.filter((key) => !CODE_TO_FINGER[key.code]).map((key) => key.code);
}
