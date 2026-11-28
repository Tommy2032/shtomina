import { describe, expect, it } from 'vitest';
import {
  CODE_TO_VC,
  MODIFIER_CODES,
  SHIFT_CODES,
  VC_TO_CODE,
  isModifierCode,
  resolveDomCode,
  resolvePhysicalCode
} from '../src/shared/keymap';

describe('native keycode mapping', () => {
  it('maps the observed scan codes from the real hook', () => {
    expect(resolvePhysicalCode(30)).toBe('KeyA');
    expect(resolvePhysicalCode(42)).toBe('ShiftLeft');
    expect(resolvePhysicalCode(16)).toBe('KeyQ');
    expect(resolvePhysicalCode(28)).toBe('Enter');
    expect(resolvePhysicalCode(82)).toBe('Numpad0');
    expect(resolvePhysicalCode(3612)).toBe('NumpadEnter');
    expect(resolvePhysicalCode(3613)).toBe('ControlRight');
    expect(resolvePhysicalCode(3640)).toBe('AltRight');
    expect(resolvePhysicalCode(3666)).toBe('Insert');
  });

  it('maps extended arrow keys reported as 0xE0xx', () => {
    expect(resolvePhysicalCode(57416)).toBe('ArrowUp');
    expect(resolvePhysicalCode(57419)).toBe('ArrowLeft');
    expect(resolvePhysicalCode(57421)).toBe('ArrowRight');
    expect(resolvePhysicalCode(57424)).toBe('ArrowDown');
  });

  it('maps extended navigation and modifier keys reported as 0x0Exx', () => {
    expect(resolvePhysicalCode(3655)).toBe('Home');
    expect(resolvePhysicalCode(3657)).toBe('PageUp');
    expect(resolvePhysicalCode(3663)).toBe('End');
    expect(resolvePhysicalCode(3665)).toBe('PageDown');
    expect(resolvePhysicalCode(3667)).toBe('Delete');
    expect(resolvePhysicalCode(3675)).toBe('MetaLeft');
    expect(resolvePhysicalCode(3676)).toBe('MetaRight');
    expect(resolvePhysicalCode(3677)).toBe('ContextMenu');
  });

  it('returns null for unknown hardware codes', () => {
    expect(resolvePhysicalCode(0xffff)).toBeNull();
    expect(resolvePhysicalCode(0)).toBeNull();
  });

  it('is a bijection for every mapped code', () => {
    for (const [raw, code] of Object.entries(VC_TO_CODE)) {
      expect(CODE_TO_VC[code], `reverse mapping for ${code}`).toBe(Number(raw));
    }
    expect(Object.keys(CODE_TO_VC)).toHaveLength(Object.keys(VC_TO_CODE).length);
  });

  it('maps every keyboard row key to a scan code', () => {
    const required = [
      'Escape',
      'Backquote',
      'Digit1',
      'Minus',
      'Equal',
      'Backspace',
      'Tab',
      'KeyQ',
      'KeyP',
      'BracketLeft',
      'BracketRight',
      'Backslash',
      'CapsLock',
      'KeyA',
      'KeyL',
      'Semicolon',
      'Quote',
      'Enter',
      'ShiftLeft',
      'KeyZ',
      'Slash',
      'ShiftRight',
      'ControlLeft',
      'MetaLeft',
      'AltLeft',
      'Space',
      'AltRight',
      'MetaRight',
      'ContextMenu',
      'ControlRight'
    ];
    for (const code of required) {
      expect(CODE_TO_VC[code], `missing scan code for ${code}`).toBeTypeOf('number');
    }
  });
});

describe('DOM fallback mapping', () => {
  it('normalises browser code names', () => {
    expect(resolveDomCode('KeyA')).toBe('KeyA');
    expect(resolveDomCode('OSLeft')).toBe('MetaLeft');
    expect(resolveDomCode('OSRight')).toBe('MetaRight');
    expect(resolveDomCode('IntlYen')).toBe('Backslash');
    expect(resolveDomCode('')).toBeNull();
  });
});

describe('modifier classification', () => {
  it('recognises every modifier', () => {
    for (const code of [
      'ShiftLeft',
      'ShiftRight',
      'ControlLeft',
      'ControlRight',
      'AltLeft',
      'AltRight',
      'MetaLeft',
      'MetaRight',
      'CapsLock',
      'NumLock',
      'ScrollLock'
    ]) {
      expect(isModifierCode(code), code).toBe(true);
    }
    expect(isModifierCode('KeyA')).toBe(false);
    expect(isModifierCode('Space')).toBe(false);
  });

  it('distinguishes shift keys', () => {
    expect(SHIFT_CODES.has('ShiftLeft')).toBe(true);
    expect(SHIFT_CODES.has('ShiftRight')).toBe(true);
    expect(SHIFT_CODES.has('ControlLeft')).toBe(false);
    expect(MODIFIER_CODES.size).toBe(11);
  });
});
