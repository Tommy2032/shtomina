import { describe, expect, it } from 'vitest';
import {
  CODE_TO_FINGER,
  FINGER_CODES,
  FINGERS,
  PALETTES,
  fingerForCode,
  fingerLabel,
  paletteColors,
  unassignedKeys
} from '../src/shared/fingers';
import { ALL_KEYS } from '../src/shared/layouts';

const EXPECTED: Record<string, string> = {
  lp: '#ef4444',
  lr: '#f97316',
  lm: '#eab308',
  li: '#22c55e',
  ri: '#06b6d4',
  rm: '#3b82f6',
  rr: '#a855f7',
  rp: '#ec4899'
};

describe('finger assignment', () => {
  it('uses the specified left-to-right colour order', () => {
    expect(PALETTES.classic.lp).toBe(EXPECTED.lp);
    expect(PALETTES.classic.lr).toBe(EXPECTED.lr);
    expect(PALETTES.classic.lm).toBe(EXPECTED.lm);
    expect(PALETTES.classic.li).toBe(EXPECTED.li);
    expect(PALETTES.classic.ri).toBe(EXPECTED.ri);
    expect(PALETTES.classic.rm).toBe(EXPECTED.rm);
    expect(PALETTES.classic.rr).toBe(EXPECTED.rr);
    expect(PALETTES.classic.rp).toBe(EXPECTED.rp);
    expect(PALETTES.classic.thumb).toBe('#cbd5e1');
  });

  it('assigns the home row correctly for touch typing', () => {
    expect(fingerForCode('KeyA')).toBe('lp');
    expect(fingerForCode('KeyS')).toBe('lr');
    expect(fingerForCode('KeyD')).toBe('lm');
    expect(fingerForCode('KeyF')).toBe('li');
    expect(fingerForCode('KeyJ')).toBe('ri');
    expect(fingerForCode('KeyK')).toBe('rm');
    expect(fingerForCode('KeyL')).toBe('rr');
    expect(fingerForCode('Semicolon')).toBe('rp');
  });

  it('assigns every rendered key exactly once', () => {
    for (const key of ALL_KEYS) {
      expect(CODE_TO_FINGER[key.code], `no finger for ${key.code}`).toBeTruthy();
    }
    expect(unassignedKeys()).toEqual([]);
  });

  it('has no key claimed by two fingers', () => {
    const seen = new Map<string, string>();
    for (const finger of FINGERS) {
      for (const code of FINGER_CODES[finger.id]) {
        expect(seen.has(code), `${code} claimed by ${seen.get(code)} and ${finger.id}`).toBe(false);
        seen.set(code, finger.id);
      }
    }
  });

  it('assigns thumbs to the space bar and neutral keys', () => {
    expect(fingerForCode('Space')).toBe('thumb');
    expect(fingerForCode('AltLeft')).toBe('thumb');
    expect(fingerForCode('Numpad0')).toBe('thumb');
  });

  it('assigns the F/J tactile bumps to the index fingers', () => {
    expect(fingerForCode('KeyF')).toBe('li');
    expect(fingerForCode('KeyJ')).toBe('ri');
  });

  it('keeps assignments independent of the active layout', () => {
    // The table is keyed by physical code only; no language parameter exists.
    expect(fingerForCode('Semicolon')).toBe('rp');
    expect(fingerForCode('BracketLeft')).toBe('rp');
    expect(fingerForCode('KeyQ')).toBe('lp');
  });
});

describe('palettes', () => {
  it('returns the selected palette', () => {
    expect(paletteColors('vivid', null).li).toBe('#30d158');
    expect(paletteColors('pastel', null).rp).toBe('#f0a6cf');
  });

  it('falls back to classic when custom colours are missing', () => {
    expect(paletteColors('custom', null)).toEqual(PALETTES.classic);
  });

  it('returns a copy so callers cannot mutate the palette', () => {
    const colors = paletteColors('classic', null);
    colors.lp = '#000000';
    expect(PALETTES.classic.lp).toBe('#ef4444');
  });

  it('uses custom colours when provided', () => {
    const custom = { ...PALETTES.classic, li: '#123456' };
    expect(paletteColors('custom', custom).li).toBe('#123456');
  });

  it('has human readable names in both languages', () => {
    expect(fingerLabel('lp', 'en')).toBe('Left pinky');
    expect(fingerLabel('lp', 'ru')).toBe('Левый мизинец');
    expect(fingerLabel('thumb', 'ru')).toBe('Большие пальцы');
  });
});
