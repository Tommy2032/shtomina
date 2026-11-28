import { describe, expect, it } from 'vitest';
import {
  CUSTOM_TEXT_DEFAULT_EN,
  CUSTOM_TEXT_DEFAULT_RU,
  DEFAULT_SETTINGS,
  looksLikeAccelerator,
  mergeSettings,
  parseSettings,
  sanitizeBounds,
  sanitizeColors,
  sanitizeSettings,
  serializeSettings
} from '../src/shared/settings';
import { PALETTES } from '../src/shared/fingers';

describe('defaults', () => {
  it('match the product specification', () => {
    expect(DEFAULT_SETTINGS.vizMode).toBe('combined');
    expect(DEFAULT_SETTINGS.density).toBe('full');
    expect(DEFAULT_SETTINGS.scale).toBe(1);
    expect(DEFAULT_SETTINGS.transparency).toBe(0.94);
    expect(DEFAULT_SETTINGS.palette).toBe('classic');
    expect(DEFAULT_SETTINGS.autoDetectLayout).toBe(true);
    expect(DEFAULT_SETTINGS.globalShortcut).toBe('Control+Alt+K');
    expect(DEFAULT_SETTINGS.trainingCategory).toBe('home');
    expect(DEFAULT_SETTINGS.difficulty).toBe('beginner');
    expect(DEFAULT_SETTINGS.showFunctionKeys).toBe(true);
    expect(DEFAULT_SETTINGS.showNavCluster).toBe(true);
    expect(DEFAULT_SETTINGS.showNumpad).toBe(true);
    expect(DEFAULT_SETTINGS.customTextEn).toBe(CUSTOM_TEXT_DEFAULT_EN);
    expect(DEFAULT_SETTINGS.customTextRu).toBe(CUSTOM_TEXT_DEFAULT_RU);
  });
});

describe('sanitisation', () => {
  it('accepts a valid settings object unchanged', () => {
    const result = sanitizeSettings(DEFAULT_SETTINGS);
    expect(result).toEqual(DEFAULT_SETTINGS);
  });

  it('falls back to defaults for garbage', () => {
    expect(sanitizeSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings('nope')).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings(42)).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings({})).toEqual(DEFAULT_SETTINGS);
  });

  it('clamps numeric ranges', () => {
    const result = sanitizeSettings({ transparency: 5, scale: 99, animationIntensity: -3 });
    expect(result.transparency).toBe(1);
    expect(result.scale).toBe(2);
    expect(result.animationIntensity).toBe(0);
    const low = sanitizeSettings({ transparency: 0.01, scale: 0.01 });
    expect(low.transparency).toBe(0.35);
    expect(low.scale).toBe(0.6);
  });

  it('rejects unknown enum values', () => {
    const result = sanitizeSettings({
      theme: 'neon',
      language: 'fr',
      vizMode: 'hologram',
      density: 'huge',
      palette: 'rainbow',
      difficulty: 'expert',
      trainingCategory: 'space',
      animationSpeed: 'warp'
    });
    expect(result.theme).toBe(DEFAULT_SETTINGS.theme);
    expect(result.language).toBe(DEFAULT_SETTINGS.language);
    expect(result.vizMode).toBe(DEFAULT_SETTINGS.vizMode);
    expect(result.density).toBe(DEFAULT_SETTINGS.density);
    expect(result.palette).toBe(DEFAULT_SETTINGS.palette);
    expect(result.difficulty).toBe(DEFAULT_SETTINGS.difficulty);
    expect(result.trainingCategory).toBe(DEFAULT_SETTINGS.trainingCategory);
    expect(result.animationSpeed).toBe(DEFAULT_SETTINGS.animationSpeed);
  });

  it('coerces booleans and keeps real values', () => {
    const result = sanitizeSettings({ alwaysOnTop: false, clickThrough: true, blur: 'yes' });
    expect(result.alwaysOnTop).toBe(false);
    expect(result.clickThrough).toBe(true);
    expect(result.blur).toBe(DEFAULT_SETTINGS.blur);
  });

  it('trims and repairs the global shortcut', () => {
    expect(sanitizeSettings({ globalShortcut: '  Control+Alt+K  ' }).globalShortcut).toBe('Control+Alt+K');
    expect(sanitizeSettings({ globalShortcut: '   ' }).globalShortcut).toBe(DEFAULT_SETTINGS.globalShortcut);
    expect(sanitizeSettings({ globalShortcut: 42 }).globalShortcut).toBe(DEFAULT_SETTINGS.globalShortcut);
  });

  it('truncates extremely long custom text', () => {
    const long = 'a'.repeat(10000);
    expect(sanitizeSettings({ customTextEn: long }).customTextEn).toHaveLength(8000);
  });

  it('validates finger colours', () => {
    const colors = sanitizeColors({ lp: '#ff0000', lr: 'red', lm: '#GGGGGG' }, null);
    expect(colors?.lp).toBe('#ff0000');
    expect(colors?.lr).toBe('#94a3b8');
    expect(colors?.lm).toBe('#94a3b8');
    expect(sanitizeColors(null, null)).toBeNull();
    expect(sanitizeColors({}, PALETTES.classic)?.li).toBe(PALETTES.classic.li);
  });

  it('validates stored overlay bounds', () => {
    expect(sanitizeBounds({ x: 10, y: 20, width: 800, height: 400 })).toEqual({
      x: 10,
      y: 20,
      width: 800,
      height: 400
    });
    expect(sanitizeBounds({ x: 'a', y: 0, width: 10, height: 10 })).toBeNull();
    expect(sanitizeBounds({ x: 0, y: 0, width: 10, height: 10 })?.width).toBe(320);
    expect(sanitizeBounds({ x: 0, y: 0, width: 99999, height: 99999 })).toEqual({
      x: 0,
      y: 0,
      width: 6000,
      height: 4000
    });
  });
});

describe('partial updates', () => {
  it('merges a patch without dropping other fields', () => {
    const next = mergeSettings(DEFAULT_SETTINGS, { theme: 'light' });
    expect(next.theme).toBe('light');
    expect(next.language).toBe(DEFAULT_SETTINGS.language);
    expect(next.showNumpad).toBe(DEFAULT_SETTINGS.showNumpad);
  });

  it('merges custom finger colours instead of replacing them', () => {
    const first = mergeSettings(DEFAULT_SETTINGS, {
      customFingerColors: { li: '#010203' } as never
    });
    const second = mergeSettings(first, {
      customFingerColors: { rp: '#040506' } as never
    });
    expect(second.customFingerColors?.li).toBe('#010203');
    expect(second.customFingerColors?.rp).toBe('#040506');
  });

  it('clears custom colours when explicitly set to null', () => {
    const custom = mergeSettings(DEFAULT_SETTINGS, {
      customFingerColors: { ...PALETTES.classic, li: '#010203' }
    });
    expect(mergeSettings(custom, { customFingerColors: null }).customFingerColors).toBeNull();
  });

  it('validates merged values', () => {
    const next = mergeSettings(DEFAULT_SETTINGS, { transparency: 9, scale: -1 });
    expect(next.transparency).toBe(1);
    expect(next.scale).toBe(0.6);
  });
});

describe('persistence format', () => {
  it('round-trips through JSON', () => {
    const custom = mergeSettings(DEFAULT_SETTINGS, {
      theme: 'light',
      language: 'ru',
      overlayBounds: { x: 12, y: 34, width: 900, height: 500 },
      customFingerColors: { ...PALETTES.vivid }
    });
    const text = serializeSettings(custom);
    expect(text.endsWith('\n')).toBe(true);
    const parsed = parseSettings(text);
    expect(parsed.recovered).toBe(false);
    expect(parsed.settings).toEqual(custom);
  });

  it('recovers from corrupted JSON', () => {
    const parsed = parseSettings('{not json');
    expect(parsed.recovered).toBe(true);
    expect(parsed.settings).toEqual(DEFAULT_SETTINGS);
  });

  it('recovers from valid JSON with the wrong shape', () => {
    const parsed = parseSettings('{"theme":"light","scale":"huge"}');
    expect(parsed.recovered).toBe(false);
    expect(parsed.settings.theme).toBe('light');
    expect(parsed.settings.scale).toBe(DEFAULT_SETTINGS.scale);
  });

  it('serialises only sanitised values', () => {
    const text = serializeSettings({ ...DEFAULT_SETTINGS, transparency: 42 } as never);
    expect(JSON.parse(text).transparency).toBe(1);
  });
});

describe('shortcut validation', () => {
  it('requires a modifier and a key', () => {
    expect(looksLikeAccelerator('Control+Alt+K')).toBe(true);
    expect(looksLikeAccelerator('Alt+F4')).toBe(true);
    expect(looksLikeAccelerator('K')).toBe(false);
    expect(looksLikeAccelerator('Control+')).toBe(false);
    expect(looksLikeAccelerator('')).toBe(false);
    expect(looksLikeAccelerator('x'.repeat(80))).toBe(false);
  });
});
