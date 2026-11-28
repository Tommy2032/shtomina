/**
 * Keyboard geometry (ANSI desktop layout, in keyboard units) and the bilingual
 * character tables for English QWERTY and Russian ЙЦУКЕН.
 *
 * Geometry is defined by physical key id, so both layouts share it exactly.
 */

import type { GridKey, KeyDef, KeyRow, Lang, RowItem, Spacer } from './types';

const k = (code: string, units = 1, kind: KeyDef['kind'] = 'char', label?: string): KeyDef => ({
  code,
  units,
  kind,
  label
});
const sp = (units: number): Spacer => ({ spacer: units });

export interface CharDef {
  plain: string;
  shift: string;
  /** Letters respond to CapsLock. */
  letter?: boolean;
}

const letter = (lower: string, upper: string): CharDef => ({
  plain: lower,
  shift: upper,
  letter: true
});

const sym = (plain: string, shift: string): CharDef => ({ plain, shift });

export const EN_CHARS: Readonly<Record<string, CharDef>> = {
  Backquote: sym('`', '~'),
  Digit1: sym('1', '!'),
  Digit2: sym('2', '@'),
  Digit3: sym('3', '#'),
  Digit4: sym('4', '$'),
  Digit5: sym('5', '%'),
  Digit6: sym('6', '^'),
  Digit7: sym('7', '&'),
  Digit8: sym('8', '*'),
  Digit9: sym('9', '('),
  Digit0: sym('0', ')'),
  Minus: sym('-', '_'),
  Equal: sym('=', '+'),
  KeyQ: letter('q', 'Q'),
  KeyW: letter('w', 'W'),
  KeyE: letter('e', 'E'),
  KeyR: letter('r', 'R'),
  KeyT: letter('t', 'T'),
  KeyY: letter('y', 'Y'),
  KeyU: letter('u', 'U'),
  KeyI: letter('i', 'I'),
  KeyO: letter('o', 'O'),
  KeyP: letter('p', 'P'),
  BracketLeft: sym('[', '{'),
  BracketRight: sym(']', '}'),
  Backslash: sym('\\', '|'),
  KeyA: letter('a', 'A'),
  KeyS: letter('s', 'S'),
  KeyD: letter('d', 'D'),
  KeyF: letter('f', 'F'),
  KeyG: letter('g', 'G'),
  KeyH: letter('h', 'H'),
  KeyJ: letter('j', 'J'),
  KeyK: letter('k', 'K'),
  KeyL: letter('l', 'L'),
  Semicolon: sym(';', ':'),
  Quote: sym("'", '"'),
  KeyZ: letter('z', 'Z'),
  KeyX: letter('x', 'X'),
  KeyC: letter('c', 'C'),
  KeyV: letter('v', 'V'),
  KeyB: letter('b', 'B'),
  KeyN: letter('n', 'N'),
  KeyM: letter('m', 'M'),
  Comma: sym(',', '<'),
  Period: sym('.', '>'),
  Slash: sym('/', '?'),
  Space: sym(' ', ' ')
};

export const RU_CHARS: Readonly<Record<string, CharDef>> = {
  Backquote: letter('ё', 'Ё'),
  Digit1: sym('1', '!'),
  Digit2: sym('2', '"'),
  Digit3: sym('3', '№'),
  Digit4: sym('4', ';'),
  Digit5: sym('5', '%'),
  Digit6: sym('6', ':'),
  Digit7: sym('7', '?'),
  Digit8: sym('8', '*'),
  Digit9: sym('9', '('),
  Digit0: sym('0', ')'),
  Minus: sym('-', '_'),
  Equal: sym('=', '+'),
  KeyQ: letter('й', 'Й'),
  KeyW: letter('ц', 'Ц'),
  KeyE: letter('у', 'У'),
  KeyR: letter('к', 'К'),
  KeyT: letter('е', 'Е'),
  KeyY: letter('н', 'Н'),
  KeyU: letter('г', 'Г'),
  KeyI: letter('ш', 'Ш'),
  KeyO: letter('щ', 'Щ'),
  KeyP: letter('з', 'З'),
  BracketLeft: letter('х', 'Х'),
  BracketRight: letter('ъ', 'Ъ'),
  Backslash: sym('\\', '/'),
  KeyA: letter('ф', 'Ф'),
  KeyS: letter('ы', 'Ы'),
  KeyD: letter('в', 'В'),
  KeyF: letter('а', 'А'),
  KeyG: letter('п', 'П'),
  KeyH: letter('р', 'Р'),
  KeyJ: letter('о', 'О'),
  KeyK: letter('л', 'Л'),
  KeyL: letter('д', 'Д'),
  Semicolon: letter('ж', 'Ж'),
  Quote: letter('э', 'Э'),
  KeyZ: letter('я', 'Я'),
  KeyX: letter('ч', 'Ч'),
  KeyC: letter('с', 'С'),
  KeyV: letter('м', 'М'),
  KeyB: letter('и', 'И'),
  KeyN: letter('т', 'Т'),
  KeyM: letter('ь', 'Ь'),
  Comma: letter('б', 'Б'),
  Period: letter('ю', 'Ю'),
  Slash: sym('.', ','),
  Space: sym(' ', ' ')
};

export const CHARS: Readonly<Record<Lang, Readonly<Record<string, CharDef>>>> = {
  en: EN_CHARS,
  ru: RU_CHARS
};

export const FIXED_LABELS: Readonly<Record<string, string>> = {
  Escape: 'Esc',
  Backspace: '⌫',
  Tab: 'Tab',
  CapsLock: 'Caps',
  Enter: 'Enter',
  ShiftLeft: 'Shift',
  ShiftRight: 'Shift',
  ControlLeft: 'Ctrl',
  ControlRight: 'Ctrl',
  AltLeft: 'Alt',
  AltRight: 'AltGr',
  MetaLeft: 'Win',
  MetaRight: 'Win',
  ContextMenu: '≡',
  Space: '',
  PrintScreen: 'PrtSc',
  ScrollLock: 'ScrLk',
  Pause: 'Pause',
  Insert: 'Ins',
  Home: 'Home',
  PageUp: 'PgUp',
  Delete: 'Del',
  End: 'End',
  PageDown: 'PgDn',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  NumLock: 'Num',
  NumpadDivide: '/',
  NumpadMultiply: '×',
  NumpadSubtract: '−',
  NumpadAdd: '+',
  NumpadEnter: 'Enter',
  NumpadDecimal: '.',
  NumpadSeparator: ',',
  NumpadClear: '5',
  IntlBackslash: '\\'
};

/** Function row: 15u wide, aligned with the main block. */
export const FUNC_ROW: RowItem[] = [
  k('Escape', 1, 'esc', 'Esc'),
  sp(0.5),
  k('F1', 1, 'func'),
  k('F2', 1, 'func'),
  k('F3', 1, 'func'),
  k('F4', 1, 'func'),
  sp(0.5),
  k('F5', 1, 'func'),
  k('F6', 1, 'func'),
  k('F7', 1, 'func'),
  k('F8', 1, 'func'),
  sp(0.5),
  k('F9', 1, 'func'),
  k('F10', 1, 'func'),
  k('F11', 1, 'func'),
  k('F12', 1, 'func'),
  sp(0.5)
];

export const MAIN_ROWS: KeyRow[] = [
  {
    id: 'digits',
    items: [
      k('Backquote'),
      k('Digit1'),
      k('Digit2'),
      k('Digit3'),
      k('Digit4'),
      k('Digit5'),
      k('Digit6'),
      k('Digit7'),
      k('Digit8'),
      k('Digit9'),
      k('Digit0'),
      k('Minus'),
      k('Equal'),
      k('Backspace', 2, 'mod', '⌫')
    ]
  },
  {
    id: 'top',
    items: [
      k('Tab', 1.5, 'mod', 'Tab'),
      k('KeyQ'),
      k('KeyW'),
      k('KeyE'),
      k('KeyR'),
      k('KeyT'),
      k('KeyY'),
      k('KeyU'),
      k('KeyI'),
      k('KeyO'),
      k('KeyP'),
      k('BracketLeft'),
      k('BracketRight'),
      k('Backslash', 1.5)
    ]
  },
  {
    id: 'home',
    items: [
      k('CapsLock', 1.75, 'mod', 'Caps'),
      k('KeyA'),
      k('KeyS'),
      k('KeyD'),
      k('KeyF'),
      k('KeyG'),
      k('KeyH'),
      k('KeyJ'),
      k('KeyK'),
      k('KeyL'),
      k('Semicolon'),
      k('Quote'),
      k('Enter', 2.25, 'mod', 'Enter')
    ]
  },
  {
    id: 'bottom',
    items: [
      k('ShiftLeft', 2.25, 'mod', 'Shift'),
      k('KeyZ'),
      k('KeyX'),
      k('KeyC'),
      k('KeyV'),
      k('KeyB'),
      k('KeyN'),
      k('KeyM'),
      k('Comma'),
      k('Period'),
      k('Slash'),
      k('ShiftRight', 2.75, 'mod', 'Shift')
    ]
  },
  {
    id: 'space',
    items: [
      k('ControlLeft', 1.25, 'mod', 'Ctrl'),
      k('MetaLeft', 1.25, 'mod', 'Win'),
      k('AltLeft', 1.25, 'mod', 'Alt'),
      k('Space', 6.25, 'space'),
      k('AltRight', 1.25, 'mod', 'AltGr'),
      k('MetaRight', 1.25, 'mod', 'Win'),
      k('ContextMenu', 1.25, 'mod', '≡'),
      k('ControlRight', 1.25, 'mod', 'Ctrl')
    ]
  }
];

/** 3u wide navigation cluster, five rows. */
export const NAV_ROWS: KeyRow[] = [
  { id: 'nav1', items: [k('PrintScreen', 1, 'nav', 'PrtSc'), k('ScrollLock', 1, 'nav', 'ScrLk'), k('Pause', 1, 'nav', 'Pause')] },
  { id: 'nav2', items: [k('Insert', 1, 'nav', 'Ins'), k('Home', 1, 'nav', 'Home'), k('PageUp', 1, 'nav', 'PgUp')] },
  { id: 'nav3', items: [k('Delete', 1, 'nav', 'Del'), k('End', 1, 'nav', 'End'), k('PageDown', 1, 'nav', 'PgDn')] },
  { id: 'nav4', items: [sp(1), k('ArrowUp', 1, 'nav', '↑'), sp(1)] },
  { id: 'nav5', items: [k('ArrowLeft', 1, 'nav', '←'), k('ArrowDown', 1, 'nav', '↓'), k('ArrowRight', 1, 'nav', '→')] }
];

/** 4u wide numeric keypad, five rows, with row/col spans. */
export const NUMPAD_GRID: GridKey[] = [
  { ...k('NumLock', 1, 'num', 'Num'), col: 1, row: 1 },
  { ...k('NumpadDivide', 1, 'num', '/'), col: 2, row: 1 },
  { ...k('NumpadMultiply', 1, 'num', '×'), col: 3, row: 1 },
  { ...k('NumpadSubtract', 1, 'num', '−'), col: 4, row: 1 },
  { ...k('Numpad7', 1, 'num', '7'), col: 1, row: 2 },
  { ...k('Numpad8', 1, 'num', '8'), col: 2, row: 2 },
  { ...k('Numpad9', 1, 'num', '9'), col: 3, row: 2 },
  { ...k('NumpadAdd', 1, 'num', '+'), col: 4, row: 2, rowSpan: 2 },
  { ...k('Numpad4', 1, 'num', '4'), col: 1, row: 3 },
  { ...k('Numpad5', 1, 'num', '5'), col: 2, row: 3 },
  { ...k('Numpad6', 1, 'num', '6'), col: 3, row: 3 },
  { ...k('Numpad1', 1, 'num', '1'), col: 1, row: 4 },
  { ...k('Numpad2', 1, 'num', '2'), col: 2, row: 4 },
  { ...k('Numpad3', 1, 'num', '3'), col: 3, row: 4 },
  { ...k('NumpadEnter', 1, 'num', 'Enter'), col: 4, row: 4, rowSpan: 2 },
  { ...k('Numpad0', 2, 'num', '0'), col: 1, row: 5, colSpan: 2 },
  { ...k('NumpadDecimal', 1, 'num', '.'), col: 3, row: 5 }
];

/** Home row physical keys (English ASDF JKL; and Russian ФЫВА ОЛДЖ). */
export const HOME_ROW_CODES = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon'];

/** Keys with the standard tactile positioning bump. */
export const BUMP_CODES = new Set(['KeyF', 'KeyJ', 'Numpad5']);

export const ALL_KEYS: KeyDef[] = (() => {
  const out: KeyDef[] = [];
  const seen = new Set<string>();
  const push = (def: KeyDef) => {
    if (seen.has(def.code)) return;
    seen.add(def.code);
    out.push(def);
  };
  FUNC_ROW.forEach((i) => !isSpacerItem(i) && push(i));
  MAIN_ROWS.forEach((r) => r.items.forEach((i) => !isSpacerItem(i) && push(i)));
  NAV_ROWS.forEach((r) => r.items.forEach((i) => !isSpacerItem(i) && push(i)));
  NUMPAD_GRID.forEach(push);
  return out;
})();

function isSpacerItem(item: RowItem): item is Spacer {
  return (item as Spacer).spacer !== undefined;
}

export function isCharKey(code: string): boolean {
  return code === 'Space' || EN_CHARS[code] !== undefined;
}

/** The character a physical key produces in a given layout. */
export function charForCode(
  code: string,
  lang: Lang,
  mods: { shift?: boolean; caps?: boolean } = {}
): string | null {
  const def = CHARS[lang][code];
  if (!def) return null;
  if (code === 'Space') return ' ';
  const shifted = def.letter ? Boolean(mods.shift) !== Boolean(mods.caps) : Boolean(mods.shift);
  return shifted ? def.shift : def.plain;
}

/** Numpad characters are layout independent. */
export function numpadCharForCode(code: string): string | null {
  if (/^Numpad[0-9]$/.test(code)) return code.slice(6);
  if (code === 'NumpadDecimal') return '.';
  if (code === 'NumpadDivide') return '/';
  if (code === 'NumpadMultiply') return '*';
  if (code === 'NumpadSubtract') return '-';
  if (code === 'NumpadAdd') return '+';
  if (code === 'NumpadEnter') return '\n';
  return null;
}

export interface KeyPressTarget {
  code: string;
  shift: boolean;
}

/**
 * Reverse lookup: which physical key produces `char` in this layout?
 * Used by the trainer to highlight the next key.
 */
export function keyForChar(char: string, lang: Lang): KeyPressTarget | null {
  if (char === '\n' || char === '\r') return { code: 'Enter', shift: false };
  if (char === '\t') return { code: 'Tab', shift: false };
  if (char === ' ') return { code: 'Space', shift: false };
  const table = CHARS[lang];
  for (const code of Object.keys(table)) {
    const def = table[code];
    if (def.plain === char) return { code, shift: false };
  }
  for (const code of Object.keys(table)) {
    const def = table[code];
    if (def.shift === char) return { code, shift: true };
  }
  return null;
}

/** Label for non-character keys. */
export function fixedLabel(code: string): string {
  if (FIXED_LABELS[code] !== undefined) return FIXED_LABELS[code];
  if (/^F[0-9]{1,2}$/.test(code)) return code;
  if (/^Numpad[0-9]$/.test(code)) return code.slice(6);
  return code;
}

export interface KeyCaption {
  /** Main (unshifted) caption. */
  primary: string;
  /** Secondary (shifted) caption, when it differs. */
  secondary: string | null;
  isChar: boolean;
}

export function keyCaption(code: string, lang: Lang): KeyCaption {
  const def = CHARS[lang][code];
  if (def && code !== 'Space') {
    const secondary = def.shift !== def.plain ? def.shift : null;
    return { primary: def.plain, secondary, isChar: true };
  }
  if (/^Numpad[0-9]$/.test(code)) {
    return { primary: code.slice(6), secondary: null, isChar: false };
  }
  return { primary: fixedLabel(code), secondary: null, isChar: false };
}

/** Number of visual rows in the main block (function row included on demand). */
export function mainRowCount(includeFuncRow: boolean): number {
  return MAIN_ROWS.length + (includeFuncRow ? 1 : 0);
}
