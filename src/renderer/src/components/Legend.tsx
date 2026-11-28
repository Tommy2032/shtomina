import type { ReactElement } from 'react';
import { FINGERS } from '@shared/fingers';
import type { FingerId } from '@shared/types';
import { useSettings } from '../store/settings';
import { HandDiagram } from './HandDiagram';

interface LegendProps {
  active: FingerId | null;
}

export function Legend({ active }: LegendProps): ReactElement {
  const settings = useSettings();
  const lang = settings.language;

  return (
    <div className="legend" role="list" aria-label={lang === 'ru' ? 'Легенда пальцев' : 'Finger legend'}>
      <div className="legend__hands" aria-hidden="true">
        <HandDiagram hand="left" active={active} size={22} />
        <HandDiagram hand="right" active={active} size={22} />
      </div>
      <div className="legend__items">
        {FINGERS.map((finger) => (
          <div
            key={finger.id}
            role="listitem"
            className="legend__item"
            data-active={active === finger.id ? '1' : undefined}
            title={lang === 'ru' ? finger.nameRu : finger.nameEn}
          >
            <span className="legend__dot" style={{ background: `var(--f-${finger.id})` }} />
            <span className="legend__name">{lang === 'ru' ? finger.nameRu : finger.nameEn}</span>
            <span className="legend__short">{finger.short}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
