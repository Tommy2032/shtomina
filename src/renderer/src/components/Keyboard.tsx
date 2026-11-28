import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactElement } from 'react';
import {
  ALL_KEYS,
  BUMP_CODES,
  FUNC_ROW,
  HOME_ROW_CODES,
  MAIN_ROWS,
  NAV_ROWS,
  NUMPAD_GRID,
  keyCaption
} from '@shared/layouts';
import type { KeyCaption } from '@shared/layouts';
import { CODE_TO_FINGER } from '@shared/fingers';
import { isSpacer } from '@shared/types';
import type { KeyDef, RowItem, VizMode } from '@shared/types';
import { useSettings } from '../store/settings';
import { useCapsLock } from '../store/keys';
import { Key } from './Key';

export interface KeyboardProps {
  mode?: VizMode;
  target?: { code: string; shift: boolean } | null;
  preview?: boolean;
}

export function Keyboard({ mode, target, preview }: KeyboardProps): ReactElement {
  const settings = useSettings();
  const caps = useCapsLock();
  const lang = settings.language;
  const viz = mode ?? settings.vizMode;

  const wrapRef = useRef<HTMLDivElement>(null);
  const [unit, setUnit] = useState(26);

  const cols = 15 + (settings.showNavCluster ? 3.5 : 0) + (settings.showNumpad ? 4.5 : 0);
  const rows = 5 + (settings.showFunctionKeys ? 1.2 : 0);

  useLayoutEffect(() => {
    const element = wrapRef.current;
    if (!element) return;
    const measure = () => {
      const width = element.clientWidth - 2;
      const height = element.clientHeight - 2;
      if (width <= 0 || height <= 0) return;
      const next = Math.min(width / cols, height / rows);
      setUnit(Math.max(7, Math.floor(next * 100) / 100));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [cols, rows]);

  const captions = useMemo(() => {
    const map = new Map<string, KeyCaption>();
    for (const def of ALL_KEYS) map.set(def.code, keyCaption(def.code, lang));
    return map;
  }, [lang]);

  const showFingerColors = viz === 'guidance' || viz === 'combined' || viz === 'training';
  const showTarget = (viz === 'training' || viz === 'combined') && Boolean(target);
  const showFingerLabels = settings.showFingerLabels && showFingerColors;

  const renderKey = (
    def: KeyDef,
    grid?: { col: number; row: number; colSpan?: number; rowSpan?: number }
  ): ReactElement => {
    const isTarget = showTarget && target?.code === def.code;
    return (
      <Key
        key={def.code}
        def={def}
        caption={captions.get(def.code) ?? { primary: def.label ?? def.code, secondary: null, isChar: false }}
        finger={CODE_TO_FINGER[def.code] ?? null}
        mode={viz}
        showFingerColors={showFingerColors}
        showFingerLabels={showFingerLabels}
        showKeyLabels={settings.showKeyLabels}
        isHome={settings.highlightHomeRow && HOME_ROW_CODES.includes(def.code)}
        isBump={BUMP_CODES.has(def.code)}
        isTarget={isTarget}
        needsShift={showTarget && Boolean(target?.shift) && (def.code === 'ShiftLeft' || def.code === 'ShiftRight')}
        isCapsOn={caps}
        grid={grid}
        preview={preview}
      />
    );
  };

  const renderItem = (item: RowItem, index: number): ReactElement => {
    if (isSpacer(item)) {
      return <span key={`sp-${index}`} className="krow__spacer" style={{ flex: `${item.spacer} 1 0px` }} />;
    }
    return renderKey(item);
  };

  const style = {
    '--u': `${unit}px`,
    width: `${cols * unit}px`,
    height: `${rows * unit}px`
  } as CSSProperties;

  return (
    <div className="kbd-wrap" ref={wrapRef}>
      <div className="kbd" style={style} data-viz={viz} data-preview={preview ? '1' : undefined}>
        {settings.showFunctionKeys ? (
          <div className="krow krow--func">{FUNC_ROW.map(renderItem)}</div>
        ) : null}
        <div className="kbd-body">
          <div className="kbd-main">
            {MAIN_ROWS.map((row) => (
              <div className="krow" key={row.id}>
                {row.items.map(renderItem)}
              </div>
            ))}
          </div>
          {settings.showNavCluster ? (
            <div className="kbd-nav">
              {NAV_ROWS.map((row) => (
                <div className="krow" key={row.id}>
                  {row.items.map(renderItem)}
                </div>
              ))}
            </div>
          ) : null}
          {settings.showNumpad ? (
            <div className="kbd-numpad">
              {NUMPAD_GRID.map((def) =>
                renderKey(def, {
                  col: def.col,
                  row: def.row,
                  colSpan: def.colSpan,
                  rowSpan: def.rowSpan
                })
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
