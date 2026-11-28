import { describe, expect, it } from 'vitest';
import {
  BASE_UNIT,
  MINIMAL_PADDING,
  MIN_HEIGHT,
  MIN_WIDTH,
  OVERLAY_PADDING,
  chromeHeight,
  clampDuringDrag,
  clampToDisplays,
  computeOverlaySize,
  defaultOverlayBounds,
  isSameBounds,
  overlayColumns,
  overlayRows,
  type DisplayInfo
} from '../src/main/geometry';
import { DEFAULT_SETTINGS } from '../src/shared/settings';
import type { Settings } from '../src/shared/types';

const PRIMARY: DisplayInfo = { id: 1, workArea: { x: 0, y: 0, width: 1920, height: 1040 } };
const SECONDARY: DisplayInfo = { id: 2, workArea: { x: 1920, y: -200, width: 1600, height: 900 } };
const LEFT: DisplayInfo = { id: 3, workArea: { x: -1920, y: 0, width: 1920, height: 1040 } };

function settings(patch: Partial<Settings> = {}): Settings {
  return { ...DEFAULT_SETTINGS, ...patch };
}

describe('overlay size', () => {
  it('counts every keyboard cluster', () => {
    expect(overlayColumns(settings())).toBe(23);
    expect(overlayRows(settings())).toBe(6.2);
    expect(overlayColumns(settings({ showNavCluster: false, showNumpad: false }))).toBe(15);
    expect(overlayRows(settings({ showFunctionKeys: false }))).toBe(5);
  });

  it('includes chrome for toolbar, training and legend', () => {
    expect(chromeHeight(settings())).toBe(OVERLAY_PADDING * 2 + 46 + 132 + 36);
    expect(
      chromeHeight(settings({ showToolbar: false, showTrainingPanel: false, showLegend: false }))
    ).toBe(OVERLAY_PADDING * 2);
  });

  it('grows with scale and respects the minimum size', () => {
    const normal = computeOverlaySize(settings());
    const large = computeOverlaySize(settings({ scale: 1.5 }));
    expect(large.width).toBeGreaterThan(normal.width);
    expect(large.height).toBeGreaterThan(normal.height);
    expect(normal.width).toBe(Math.round(23 * BASE_UNIT + OVERLAY_PADDING * 2));
    const tiny = computeOverlaySize(settings({ scale: 0.1 }));
    expect(tiny.width).toBe(MIN_WIDTH);
    expect(tiny.height).toBeGreaterThanOrEqual(MIN_HEIGHT);
  });

  it('shrinks when clusters are hidden', () => {
    const full = computeOverlaySize(settings());
    const compact = computeOverlaySize(
      settings({ showNumpad: false, showNavCluster: false, showFunctionKeys: false })
    );
    expect(compact.width).toBeLessThan(full.width);
    expect(compact.height).toBeLessThan(full.height);
  });

  it('adapts chrome height to vizMode and training activity', () => {
    const combined = computeOverlaySize(settings({ vizMode: 'combined' }));
    const guidance = computeOverlaySize(settings({ vizMode: 'guidance' }));
    const guidanceTraining = computeOverlaySize({ ...settings({ vizMode: 'guidance' }), trainingActive: true });
    const minimal = computeOverlaySize(settings({ vizMode: 'minimal' }));

    expect(guidance.height).toBeLessThan(combined.height);
    expect(guidanceTraining.height).toBe(combined.height);
    expect(minimal.height).toBeLessThan(guidance.height);
    expect(chromeHeight(settings({ vizMode: 'minimal' }))).toBe(MINIMAL_PADDING * 2 + 46);
  });
});

describe('default placement', () => {
  it('centres horizontally and sits above the bottom edge', () => {
    const bounds = defaultOverlayBounds(settings(), [PRIMARY], PRIMARY.id);
    expect(bounds.x).toBe(Math.round((1920 - bounds.width) / 2));
    expect(bounds.y).toBe(1040 - bounds.height - 32);
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(1040);
  });

  it('works on a display with negative coordinates', () => {
    const bounds = defaultOverlayBounds(settings(), [PRIMARY, LEFT], LEFT.id);
    expect(bounds.x).toBeGreaterThanOrEqual(LEFT.workArea.x);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(LEFT.workArea.x + LEFT.workArea.width);
  });

  it('falls back to a sane area when no displays are reported', () => {
    const bounds = defaultOverlayBounds(settings(), []);
    expect(bounds.width).toBeGreaterThan(0);
    expect(bounds.height).toBeGreaterThan(0);
  });
});

describe('multi-monitor clamping', () => {
  it('leaves a visible overlay untouched', () => {
    const bounds = { x: 100, y: 100, width: 800, height: 400 };
    expect(clampToDisplays(bounds, [PRIMARY, SECONDARY])).toEqual(bounds);
  });

  it('keeps the overlay reachable on the secondary display', () => {
    const bounds = { x: 2400, y: -100, width: 800, height: 400 };
    expect(clampToDisplays(bounds, [PRIMARY, SECONDARY])).toEqual(bounds);
  });

  it('re-centres an overlay that was left on an unplugged monitor', () => {
    const bounds = { x: 5000, y: 5000, width: 800, height: 400 };
    const result = clampToDisplays(bounds, [PRIMARY]);
    expect(result.x).toBeGreaterThanOrEqual(0);
    expect(result.x + result.width).toBeLessThanOrEqual(PRIMARY.workArea.width);
    expect(result.y).toBeGreaterThanOrEqual(0);
    expect(result.y + result.height).toBeLessThanOrEqual(PRIMARY.workArea.height);
  });

  it('allows an overlay to hang partly off-screen but keeps 80px visible', () => {
    const bounds = { x: 1850, y: 900, width: 800, height: 400 };
    const result = clampToDisplays(bounds, [PRIMARY]);
    expect(result.x).toBe(1920 - 80);
    expect(result.y).toBe(900);
    // 80px of the window remains on screen.
    expect(result.x).toBeLessThan(1920);
  });

  it('clamps oversized bounds to the largest display', () => {
    const bounds = { x: 0, y: 0, width: 5000, height: 3000 };
    const result = clampToDisplays(bounds, [PRIMARY]);
    expect(result.width).toBe(PRIMARY.workArea.width);
    expect(result.height).toBe(PRIMARY.workArea.height);
  });

  it('pulls a fully off-screen window back while dragging', () => {
    const bounds = { x: 6000, y: 4000, width: 800, height: 400 };
    const result = clampDuringDrag(bounds, [PRIMARY]);
    expect(result.x).toBe(PRIMARY.workArea.width - 64);
    expect(result.y).toBe(PRIMARY.workArea.height - 64);
  });

  it('does not interfere with normal dragging', () => {
    const bounds = { x: 10, y: 20, width: 800, height: 400 };
    expect(clampDuringDrag(bounds, [PRIMARY])).toEqual(bounds);
  });

  it('compares bounds with a pixel tolerance', () => {
    expect(isSameBounds({ x: 0, y: 0, width: 10, height: 10 }, { x: 1, y: 0, width: 10, height: 10 })).toBe(true);
    expect(isSameBounds({ x: 0, y: 0, width: 10, height: 10 }, { x: 4, y: 0, width: 10, height: 10 })).toBe(false);
    expect(isSameBounds(null, null)).toBe(true);
  });
});
