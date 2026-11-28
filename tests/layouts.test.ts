import { describe, expect, it } from 'vitest';
import {
  ALL_KEYS,
  BUMP_CODES,
  CHARS,
  FUNC_ROW,
  HOME_ROW_CODES,
  MAIN_ROWS,
  NAV_ROWS,
  NUMPAD_GRID,
  charForCode,
  fixedLabel,
  isCharKey,
  keyCaption,
  keyForChar,
  mainRowCount
} from '../src/shared/layouts';
import { isSpacer } from '../src/shared/types';
import type { Lang } from '../src/shared/types';

const LANGS: Lang[] = ['en', 'ru'];

function rowUnits(items: Array<{ units?: number; spacer?: number }>): number {
  return items.reduce((sum, item) => sum + (isSpacer(item as never) ? (item.spacer as number) : (item.units as number)), 0);
}

describe('keyboard geometry', () => {
  it('every main row is exactly 15 keyboard units wide', () => {
    for (const row of MAIN_ROWS) {
      expect(rowUnits(row.items as never), row.id).toBeCloseTo(15, 6);
    }
  });

  it('the function row is exactly 15 units wide', () => {
    expect(rowUnits(FUNC_ROW as never)).toBeCloseTo(15, 6);
  });

  it('nav cluster is 3u wide and has five rows', () => {
    expect(NAV_ROWS).toHaveLength(5);
    for (const row of NAV_ROWS) expect(rowUnits(row.items as never)).toBeCloseTo(3, 6);
  });

  it('numpad grid fills 4x5 cells without overlapping', () => {
    const used = new Set<string>();
    for (const key of NUMPAD_GRID) {
      const colSpan = key.colSpan ?? 1;
      const rowSpan = key.rowSpan ?? 1;
      for (let c = key.col; c < key.col + colSpan; c++) {
        for (let r = key.row; r < key.row + rowSpan; r++) {
          const cell = `${c}:${r}`;
          expect(used.has(cell), `overlap at ${cell}`).toBe(false);
          used.add(cell);
          expect(c).toBeLessThanOrEqual(4);
          expect(r).toBeLessThanOrEqual(5);
        }
      }
    }
    expect(used.size).toBe(20);
  });

  it('has no duplicate physical keys', () => {
    const codes = ALL_KEYS.map((key) => key.code);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it('home row codes and tactile bumps are present on the keyboard', () => {
    const codes = new Set(ALL_KEYS.map((key) => key.code));
    for (const code of HOME_ROW_CODES) expect(codes.has(code), code).toBe(true);
    for (const code of BUMP_CODES) expect(codes.has(code), code).toBe(true);
    expect(mainRowCount(false)).toBe(5);
    expect(mainRowCount(true)).toBe(6);
  });
});

describe('character tables', () => {
  it('maps English letters and shifted punctuation', () => {
    expect(charForCode('KeyA', 'en')).toBe('a');
    expect(charForCode('KeyA', 'en', { shift: true })).toBe('A');
    expect(charForCode('KeyA', 'en', { caps: true })).toBe('A');
    expect(charForCode('KeyA', 'en', { shift: true, caps: true })).toBe('a');
    expect(charForCode('Digit1', 'en', { shift: true })).toBe('!');
    expect(charForCode('Semicolon', 'en', { shift: true })).toBe(':');
    expect(charForCode('Backslash', 'en')).toBe('\\');
    expect(charForCode('Space', 'en')).toBe(' ');
  });

  it('maps the Russian ЙЦУКЕН layout exactly', () => {
    const home: Record<string, string> = {
      KeyA: 'ф',
      KeyS: 'ы',
      KeyD: 'в',
      KeyF: 'а',
      KeyG: 'п',
      KeyH: 'р',
      KeyJ: 'о',
      KeyK: 'л',
      KeyL: 'д',
      Semicolon: 'ж',
      Quote: 'э',
      KeyQ: 'й',
      KeyW: 'ц',
      KeyE: 'у',
      KeyR: 'к',
      KeyT: 'е',
      KeyY: 'н',
      KeyU: 'г',
      KeyI: 'ш',
      KeyO: 'щ',
      KeyP: 'з',
      BracketLeft: 'х',
      BracketRight: 'ъ',
      Backquote: 'ё',
      KeyZ: 'я',
      KeyX: 'ч',
      KeyC: 'с',
      KeyV: 'м',
      KeyB: 'и',
      KeyN: 'т',
      KeyM: 'ь',
      Comma: 'б',
      Period: 'ю',
      Slash: '.'
    };
    for (const [code, char] of Object.entries(home)) {
      expect(charForCode(code, 'ru'), code).toBe(char);
      if (/\p{L}/u.test(char)) {
        expect(charForCode(code, 'ru', { shift: true }), `${code} shift`).toBe(char.toUpperCase());
      }
    }
    expect(charForCode('Slash', 'ru', { shift: true })).toBe(',');
  });

  it('maps Russian shifted symbols from the real Windows layout', () => {
    expect(charForCode('Digit2', 'ru', { shift: true })).toBe('"');
    expect(charForCode('Digit3', 'ru', { shift: true })).toBe('№');
    expect(charForCode('Digit4', 'ru', { shift: true })).toBe(';');
    expect(charForCode('Digit6', 'ru', { shift: true })).toBe(':');
    expect(charForCode('Digit7', 'ru', { shift: true })).toBe('?');
    expect(charForCode('Slash', 'ru', { shift: true })).toBe(',');
  });

  it('keeps physical geometry identical between layouts', () => {
    for (const code of Object.keys(CHARS.en)) {
      expect(CHARS.ru[code], `missing ru mapping for ${code}`).toBeDefined();
    }
    for (const code of Object.keys(CHARS.ru)) {
      expect(CHARS.en[code], `missing en mapping for ${code}`).toBeDefined();
    }
  });
});

describe('reverse lookup', () => {
  it('finds the physical key for every character in both layouts', () => {
    for (const lang of LANGS) {
      const table = CHARS[lang];
      for (const [code, def] of Object.entries(table)) {
        if (code === 'Space') continue;
        expect(keyForChar(def.plain, lang), `${lang} ${def.plain}`).toEqual({ code, shift: false });
        if (def.shift !== def.plain) {
          expect(keyForChar(def.shift, lang), `${lang} ${def.shift}`).toEqual({ code, shift: true });
        }
      }
    }
  });

  it('handles whitespace and control characters', () => {
    expect(keyForChar(' ', 'en')).toEqual({ code: 'Space', shift: false });
    expect(keyForChar('\n', 'en')).toEqual({ code: 'Enter', shift: false });
    expect(keyForChar('\t', 'ru')).toEqual({ code: 'Tab', shift: false });
    expect(keyForChar('€', 'en')).toBeNull();
  });

  it('distinguishes characters that only exist in one layout', () => {
    expect(keyForChar('ж', 'ru')).toEqual({ code: 'Semicolon', shift: false });
    expect(keyForChar('ж', 'en')).toBeNull();
    expect(keyForChar(';', 'en')).toEqual({ code: 'Semicolon', shift: false });
    expect(keyForChar(';', 'ru')).toEqual({ code: 'Digit4', shift: true });
  });
});

describe('captions', () => {
  it('shows both levels for shifted symbols and letters', () => {
    expect(keyCaption('Digit1', 'en')).toEqual({ primary: '1', secondary: '!', isChar: true });
    expect(keyCaption('KeyA', 'en')).toEqual({ primary: 'a', secondary: 'A', isChar: true });
    expect(keyCaption('KeyA', 'ru')).toEqual({ primary: 'ф', secondary: 'Ф', isChar: true });
  });

  it('labels non-character keys', () => {
    expect(keyCaption('ShiftLeft', 'en').primary).toBe('Shift');
    expect(keyCaption('Enter', 'ru').primary).toBe('Enter');
    expect(keyCaption('Numpad7', 'en').primary).toBe('7');
    expect(fixedLabel('F12')).toBe('F12');
    expect(fixedLabel('ArrowUp')).toBe('↑');
    expect(isCharKey('KeyA')).toBe(true);
    expect(isCharKey('ShiftLeft')).toBe(false);
  });
});
