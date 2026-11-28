import { memo } from 'react';
import type { CSSProperties, ReactElement } from 'react';
import { FINGER_BY_ID } from '@shared/fingers';
import type { KeyDef, FingerId, VizMode } from '@shared/types';
import type { KeyCaption } from '@shared/layouts';
import { useKeyVisual } from '../store/keys';

export interface KeyProps {
  def: KeyDef;
  caption: KeyCaption;
  finger: FingerId | null;
  mode: VizMode;
  showFingerColors: boolean;
  showFingerLabels: boolean;
  showKeyLabels: boolean;
  isHome: boolean;
  isBump: boolean;
  isTarget: boolean;
  needsShift: boolean;
  isCapsOn: boolean;
  grid?: { col: number; row: number; colSpan?: number; rowSpan?: number };
  preview?: boolean;
}

function KeyImpl(props: KeyProps): ReactElement {
  const {
    def,
    caption,
    finger,
    mode,
    showFingerColors,
    showFingerLabels,
    showKeyLabels,
    isHome,
    isBump,
    isTarget,
    needsShift,
    isCapsOn,
    grid,
    preview
  } = props;

  const visual = useKeyVisual(def.code);

  const tint = !showFingerColors
    ? '0%'
    : isTarget
      ? '42%'
      : isHome
        ? '24%'
        : mode === 'training'
          ? '9%'
          : '15%';

  const style = {
    '--fc': finger ? `var(--f-${finger})` : 'var(--neutral)',
    '--tint': tint,
    ...(grid
      ? {
          gridColumn: `${grid.col} / span ${grid.colSpan ?? 1}`,
          gridRow: `${grid.row} / span ${grid.rowSpan ?? 1}`
        }
      : { flex: `${def.units} 1 0px` })
  } as unknown as CSSProperties;

  const classes = ['key'];
  if (def.kind !== 'char') classes.push(`key--${def.kind}`);
  if (isHome) classes.push('key--home');
  if (isBump) classes.push('key--bump');
  if (isTarget) classes.push('key--target');
  if (needsShift) classes.push('key--shift-hint');
  if (visual.pressed) classes.push('key--pressed');
  if (preview) classes.push('key--preview');

  return (
    <button
      type="button"
      className={classes.join(' ')}
      style={style}
      tabIndex={-1}
      aria-label={caption.primary || def.code}
      data-kind={def.kind}
      data-caps={def.code === 'CapsLock' && isCapsOn ? 'on' : undefined}
      data-finger={finger ?? undefined}
      onMouseDown={(event) => event.preventDefault()}
    >
      {showKeyLabels && caption.secondary ? <span className="key__shift">{caption.secondary}</span> : null}
      {showKeyLabels && caption.primary ? <span className="key__label">{caption.primary}</span> : null}
      {showFingerColors && showFingerLabels && finger ? (
        <span className="key__finger">{FINGER_BY_ID[finger].short}</span>
      ) : null}
      {isBump ? <span className="key__bump" aria-hidden="true" /> : null}
      {isTarget ? <span className="key__caret" aria-hidden="true" /> : null}
      {visual.pressed ? <span key={visual.seq} className="key__ripple" aria-hidden="true" /> : null}
      <span
        key={`flash-${visual.feedbackSeq}`}
        className={`key__flash${visual.feedback === 'none' ? '' : ` key__flash--${visual.feedback}`}`}
        aria-hidden="true"
      />
    </button>
  );
}

export const Key = memo(KeyImpl);
