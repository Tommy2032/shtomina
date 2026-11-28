import type { ReactElement } from 'react';
import type { FingerId } from '@shared/types';

interface HandDiagramProps {
  hand: 'left' | 'right';
  active?: FingerId | null;
  size?: number;
  dim?: boolean;
}

const FINGER_GEOMETRY: Array<{ finger: FingerId; x: number; y: number; w: number; h: number; rotate?: number }> = [
  { finger: 'lp', x: 13, y: 20, w: 9, h: 25 },
  { finger: 'lr', x: 24, y: 12, w: 9, h: 33 },
  { finger: 'lm', x: 35, y: 8, w: 9, h: 37 },
  { finger: 'li', x: 46, y: 15, w: 9, h: 30 },
  { finger: 'thumb', x: 55, y: 42, w: 10, h: 24, rotate: 32 }
];

/** Minimalist hand silhouette used to show the active finger / hand zone. */
export function HandDiagram({ hand, active, size = 34, dim = false }: HandDiagramProps): ReactElement {
  const fingers = FINGER_GEOMETRY.map((item) => {
    const fingerId: FingerId =
      item.finger === 'thumb' ? 'thumb' : ((hand === 'left' ? item.finger : `r${item.finger.slice(1)}`) as FingerId);
    const on = active === fingerId;
    return (
      <rect
        key={item.finger}
        x={item.x}
        y={item.y}
        width={item.w}
        height={item.h}
        rx={item.w / 2}
        fill={`var(--f-${fingerId})`}
        opacity={dim ? 0.25 : on ? 1 : 0.42}
        transform={item.rotate ? `rotate(${item.rotate} ${item.x + item.w / 2} ${item.y + item.h / 2})` : undefined}
        className={on && !dim ? 'hand__finger hand__finger--active' : 'hand__finger'}
      />
    );
  });

  return (
    <svg
      className="hand"
      width={size}
      height={size * (78 / 72)}
      viewBox="0 0 72 78"
      aria-hidden="true"
      style={hand === 'right' ? { transform: 'scaleX(-1)' } : undefined}
    >
      <rect x={11} y={34} width={48} height={40} rx={16} fill="var(--hand-palm, rgba(148,163,184,0.22))" />
      {fingers}
    </svg>
  );
}
