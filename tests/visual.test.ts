// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { applyVisualSettings } from '../src/renderer/src/store/settings';
import { DEFAULT_SETTINGS } from '../src/shared/settings';
import { PALETTES } from '../src/shared/fingers';
import type { Settings } from '../src/shared/types';

function settings(patch: Partial<Settings> = {}): Settings {
  return { ...DEFAULT_SETTINGS, ...patch };
}

function cssVar(name: string): string {
  return document.documentElement.style.getPropertyValue(name);
}

describe('appearance application', () => {
  it('writes the theme, transparency, animation speed and intensity to CSS variables', () => {
    applyVisualSettings(
      settings({
        theme: 'light',
        transparency: 0.8,
        animationSpeed: 'fast',
        animationIntensity: 0.5,
        blur: false
      })
    );
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(cssVar('--panel-alpha')).toBe('0.8');
    expect(cssVar('--speed')).toBe('0.7');
    expect(cssVar('--intensity')).toBe('0.5');
    expect(cssVar('--blur')).toBe('0px');
  });

  it('resolves the system theme to dark when the OS preference is unknown', () => {
    applyVisualSettings(settings({ theme: 'system' }));
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('exposes all nine finger colours as CSS variables', () => {
    applyVisualSettings(settings({ palette: 'vivid' }));
    for (const [finger, colour] of Object.entries(PALETTES.vivid)) {
      expect(cssVar(`--f-${finger}`)).toBe(colour);
    }
  });

  it('uses custom finger colours when the custom palette is selected', () => {
    const custom = { ...PALETTES.classic, li: '#123456', rp: '#abcdef' };
    applyVisualSettings(settings({ palette: 'custom', customFingerColors: custom }));
    expect(cssVar('--f-li')).toBe('#123456');
    expect(cssVar('--f-rp')).toBe('#abcdef');
  });

  it('enables and disables blur dataset attribute alongside --blur', () => {
    applyVisualSettings(settings({ blur: true }));
    expect(cssVar('--blur')).toBe('18px');
    expect(document.documentElement.dataset.blur).toBe('1');

    applyVisualSettings(settings({ blur: false }));
    expect(cssVar('--blur')).toBe('0px');
    expect(document.documentElement.dataset.blur).toBe('0');
  });
});
