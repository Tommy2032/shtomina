/**
 * Overlay geometry: default sizes and multi-monitor safe bounds maths.
 * Pure functions so the tricky parts can be unit-tested.
 */

import type { Settings, VizMode } from '../shared/types';

export interface WorkArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DisplayInfo {
  id: number;
  workArea: WorkArea;
}

export interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const BASE_UNIT = 32;
export const OVERLAY_PADDING = 12;
export const MINIMAL_PADDING = 8;
export const TOOLBAR_HEIGHT = 46;
export const TRAINING_PANEL_HEIGHT = 132;
export const LEGEND_HEIGHT = 36;
export const MIN_WIDTH = 430;
export const MIN_HEIGHT = 220;

type SizeSettings = Pick<
  Settings,
  | 'showNavCluster'
  | 'showNumpad'
  | 'showFunctionKeys'
  | 'showToolbar'
  | 'showTrainingPanel'
  | 'showLegend'
  | 'scale'
> & {
  vizMode?: VizMode;
  trainingActive?: boolean;
};

/** Keyboard units across (main block 15u + optional clusters). */
export function overlayColumns(settings: SizeSettings): number {
  return 15 + (settings.showNavCluster ? 3.5 : 0) + (settings.showNumpad ? 4.5 : 0);
}

/** Keyboard units down (5 main rows + optional function row). */
export function overlayRows(settings: SizeSettings): number {
  return 5 + (settings.showFunctionKeys ? 1.2 : 0);
}

export function effectiveChromeVisibility(settings: SizeSettings): {
  padding: number;
  toolbar: boolean;
  training: boolean;
  legend: boolean;
} {
  const minimal = settings.vizMode === 'minimal';
  const showTrainingByMode =
    !settings.vizMode ||
    settings.vizMode === 'combined' ||
    settings.vizMode === 'training' ||
    Boolean(settings.trainingActive);
  return {
    padding: minimal ? MINIMAL_PADDING : OVERLAY_PADDING,
    toolbar: settings.showToolbar,
    training: settings.showTrainingPanel && !minimal && showTrainingByMode,
    legend: settings.showLegend && !minimal
  };
}

export function chromeHeight(settings: SizeSettings): number {
  const vis = effectiveChromeVisibility(settings);
  return (
    vis.padding * 2 +
    (vis.toolbar ? TOOLBAR_HEIGHT : 0) +
    (vis.training ? TRAINING_PANEL_HEIGHT : 0) +
    (vis.legend ? LEGEND_HEIGHT : 0)
  );
}

export function computeOverlaySize(settings: SizeSettings): { width: number; height: number } {
  const unit = BASE_UNIT * settings.scale;
  const vis = effectiveChromeVisibility(settings);
  const width = Math.round(overlayColumns(settings) * unit + vis.padding * 2);
  const height = Math.round(overlayRows(settings) * unit + chromeHeight(settings));
  return {
    width: Math.max(MIN_WIDTH, width),
    height: Math.max(MIN_HEIGHT, height)
  };
}

function intersectionArea(a: Bounds, b: WorkArea): number {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

function clampSize(bounds: Bounds, displays: DisplayInfo[]): Bounds {
  const maxW = Math.max(...displays.map((d) => d.workArea.width), MIN_WIDTH);
  const maxH = Math.max(...displays.map((d) => d.workArea.height), MIN_HEIGHT);
  return {
    ...bounds,
    width: Math.round(Math.min(Math.max(bounds.width, MIN_WIDTH), maxW)),
    height: Math.round(Math.min(Math.max(bounds.height, MIN_HEIGHT), maxH))
  };
}

/** Default placement: horizontally centred, 32px above the bottom of the primary display. */
export function defaultOverlayBounds(
  settings: SizeSettings,
  displays: DisplayInfo[],
  primaryId?: number
): Bounds {
  const size = computeOverlaySize(settings);
  const primary =
    displays.find((d) => d.id === primaryId) ?? displays.find((d) => d.workArea.y === 0) ?? displays[0];
  const area = primary?.workArea ?? { x: 0, y: 0, width: 1920, height: 1040 };
  const width = Math.min(size.width, area.width - 16);
  const height = Math.min(size.height, area.height - 16);
  return {
    x: Math.round(area.x + (area.width - width) / 2),
    y: Math.round(area.y + area.height - height - 32),
    width,
    height
  };
}

/**
 * Keep the overlay reachable. If it is mostly off every display (monitor
 * unplugged, resolution change) it is re-centred on the nearest display.
 */
export function clampToDisplays(
  bounds: Bounds,
  displays: DisplayInfo[],
  minVisible = 80
): Bounds {
  if (displays.length === 0) return { ...bounds };
  const sized = clampSize(bounds, displays);

  let best: DisplayInfo | null = null;
  let bestArea = 0;
  for (const display of displays) {
    const area = intersectionArea(sized, display.workArea);
    if (area > bestArea) {
      bestArea = area;
      best = display;
    }
  }

  if (!best || bestArea < minVisible * minVisible) {
    const anchor = best ?? nearestDisplay(sized, displays);
    const area = anchor.workArea;
    return {
      x: Math.round(area.x + (area.width - sized.width) / 2),
      y: Math.round(area.y + (area.height - sized.height) / 2),
      width: sized.width,
      height: sized.height
    };
  }

  const area = best.workArea;
  return {
    ...sized,
    x: Math.round(
      Math.min(
        Math.max(sized.x, area.x - sized.width + minVisible),
        area.x + area.width - minVisible
      )
    ),
    y: Math.round(
      Math.min(
        Math.max(sized.y, area.y - sized.height + minVisible),
        area.y + area.height - minVisible
      )
    )
  };
}

function nearestDisplay(bounds: Bounds, displays: DisplayInfo[]): DisplayInfo {
  const cx = bounds.x + bounds.width / 2;
  const cy = bounds.y + bounds.height / 2;
  let best = displays[0];
  let bestDist = Number.POSITIVE_INFINITY;
  for (const display of displays) {
    const dx = cx - (display.workArea.x + display.workArea.width / 2);
    const dy = cy - (display.workArea.y + display.workArea.height / 2);
    const dist = dx * dx + dy * dy;
    if (dist < bestDist) {
      bestDist = dist;
      best = display;
    }
  }
  return best;
}

/** Keep the whole window inside one display while dragging (allows crossing monitors). */
export function clampDuringDrag(bounds: Bounds, displays: DisplayInfo[], minVisible = 64): Bounds {
  if (displays.length === 0) return { ...bounds };
  const visible = displays.some((d) => intersectionArea(bounds, d.workArea) > 0);
  if (visible) return { ...bounds };
  // Fully off every display: pull it back to the nearest one.
  const anchor = nearestDisplay(bounds, displays).workArea;
  return {
    ...bounds,
    x: Math.round(Math.min(Math.max(bounds.x, anchor.x), anchor.x + anchor.width - minVisible)),
    y: Math.round(Math.min(Math.max(bounds.y, anchor.y), anchor.y + anchor.height - minVisible))
  };
}

export function isSameBounds(a: Bounds | null, b: Bounds | null, tolerance = 2): boolean {
  if (!a || !b) return a === b;
  return (
    Math.abs(a.x - b.x) <= tolerance &&
    Math.abs(a.y - b.y) <= tolerance &&
    Math.abs(a.width - b.width) <= tolerance &&
    Math.abs(a.height - b.height) <= tolerance
  );
}
