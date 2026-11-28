import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, ReactElement } from 'react';
import type { Density, ThemeMode, VizMode } from '@shared/types';
import { api } from '../bridge';
import { setSettings, useSettings } from '../store/settings';
import { startSession, stopSession, useTraining } from '../store/training';
import { useRuntime } from '../store/runtime';
import { Icon, type IconName } from './Icon';
import { MODE_LABELS, THEME_LABELS } from '../lib/labels';
import { VIZ_MODES } from '../hooks/useDesktop';

const MODE_ICONS: Record<VizMode, IconName> = {
  guidance: 'hand',
  live: 'keyboard',
  training: 'target',
  combined: 'sparkles',
  minimal: 'minimal'
};

const THEMES: ThemeMode[] = ['dark', 'light', 'system'];
const DENSITIES: Density[] = ['compact', 'full'];

import type { RefObject } from 'react';

function useOutsideClose(
  open: boolean,
  containerRef: RefObject<HTMLElement | null>,
  close: () => void
): void {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    const onPointerDown = (event: PointerEvent) => {
      const el = containerRef.current;
      if (el && !el.contains(event.target as Node)) close();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPointerDown, true);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onPointerDown, true);
    };
  }, [open, containerRef, close]);
}

export function Toolbar(): ReactElement {
  const settings = useSettings();
  const training = useTraining();
  const runtime = useRuntime();
  const [popover, setPopover] = useState<'none' | 'appearance'>('none');
  const popoverRef = useRef<HTMLDivElement>(null);
  const lang = settings.language;

  useOutsideClose(popover !== 'none', popoverRef, () => setPopover('none'));

  const startDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (target.closest('button, input, select, .no-drag')) return;
    event.preventDefault();
    api.beginDrag();
    const end = () => {
      api.endDrag();
      window.removeEventListener('pointerup', end);
    };
    window.addEventListener('pointerup', end);
  };

  const hookDown = runtime.status?.hook.running === false;
  const clickThrough = settings.clickThrough;

  return (
    <div className="toolbar" onPointerDown={startDrag}>
      <div className="toolbar__grip" title={lang === 'ru' ? 'Перетащите, чтобы переместить' : 'Drag to move'}>
        <Icon name="grip" size={14} />
      </div>
      <div className="toolbar__brand">
        <span className="toolbar__logo" aria-hidden="true">
          <Icon name="keyboard" size={15} />
        </span>
        <span className="toolbar__title">Shtomina</span>
      </div>

      <div className="seg no-drag" role="group" aria-label="Layout">
        <button
          type="button"
          className={`seg__btn${lang === 'en' ? ' is-active' : ''}`}
          onClick={() => setSettings({ language: 'en' }, true)}
          title="English — QWERTY"
        >
          EN
        </button>
        <button
          type="button"
          className={`seg__btn${lang === 'ru' ? ' is-active' : ''}`}
          onClick={() => setSettings({ language: 'ru' }, true)}
          title="Русский — ЙЦУКЕН"
        >
          RU
        </button>
        <button
          type="button"
          className={`seg__auto${settings.autoDetectLayout ? ' is-on' : ''}`}
          onClick={() => setSettings({ autoDetectLayout: !settings.autoDetectLayout }, true)}
          title={
            settings.autoDetectLayout
              ? lang === 'ru'
                ? 'Следит за раскладкой ОС — нажмите, чтобы отключить'
                : 'Following the OS layout — click to disable'
              : lang === 'ru'
                ? 'Включить автоопределение раскладки'
                : 'Enable automatic layout detection'
          }
          aria-label="Automatic layout detection"
        >
          <span className="dot" />
        </button>
      </div>

      <div className="seg seg--modes no-drag" role="group" aria-label="Visualization mode">
        {VIZ_MODES.map((mode) => (
          <button
            key={mode}
            type="button"
            className={`seg__btn seg__btn--icon${settings.vizMode === mode ? ' is-active' : ''}`}
            onClick={() => setSettings({ vizMode: mode }, true)}
            title={`${MODE_LABELS[mode][lang]} — ${lang === 'ru' ? MODE_LABELS[mode].hintRu : MODE_LABELS[mode].hintEn}`}
            aria-label={MODE_LABELS[mode][lang]}
          >
            <Icon name={MODE_ICONS[mode]} size={15} />
          </button>
        ))}
      </div>

      <button
        type="button"
        className={`toolbar__btn no-drag${training.active ? ' is-active' : ''}`}
        onClick={() => (training.active ? stopSession() : startSession({ lang: settings.trainingLanguage }))}
        title={
          training.active
            ? lang === 'ru'
              ? 'Остановить тренировку'
              : 'Stop training'
            : lang === 'ru'
              ? 'Начать тренировку'
              : 'Start training'
        }
        aria-label="Training"
      >
        <Icon name={training.active ? 'stop' : 'play'} size={15} />
      </button>

      <div className="toolbar__spacer" />

      {hookDown ? (
        <button
          type="button"
          className="toolbar__btn toolbar__btn--warn no-drag"
          onClick={() => api.openSettings()}
          title={lang === 'ru' ? 'Глобальный перехват клавиш недоступен' : 'Global key monitoring unavailable'}
        >
          <Icon name="alert" size={15} />
        </button>
      ) : null}

      {clickThrough ? (
        <button
          type="button"
          className="toolbar__badge no-drag"
          onClick={() => setSettings({ clickThrough: false }, true)}
          title={lang === 'ru' ? 'Режим сквозных кликов включён' : 'Click-through mode is on'}
        >
          <Icon name="pin" size={12} />
          {lang === 'ru' ? 'Сквозной' : 'Click-through'}
        </button>
      ) : null}

      <button
        type="button"
        className={`toolbar__btn no-drag${settings.showLegend ? ' is-active' : ''}`}
        onClick={() => setSettings({ showLegend: !settings.showLegend }, true)}
        title={lang === 'ru' ? 'Легенда пальцев' : 'Finger legend'}
        aria-label="Finger legend"
      >
        <Icon name="palette" size={15} />
      </button>

      <div className="toolbar__popover-anchor no-drag" ref={popoverRef}>
        <button
          type="button"
          className={`toolbar__btn${popover === 'appearance' ? ' is-active' : ''}`}
          onClick={() => setPopover(popover === 'appearance' ? 'none' : 'appearance')}
          title={lang === 'ru' ? 'Прозрачность и размер' : 'Transparency and size'}
          aria-label="Appearance"
        >
          <Icon name="sliders" size={15} />
        </button>
        {popover === 'appearance' ? (
          <div className="popover">
            <label className="popover__row">
              <span>{lang === 'ru' ? 'Прозрачность' : 'Transparency'}</span>
              <input
                type="range"
                min={0.35}
                max={1}
                step={0.01}
                value={settings.transparency}
                onChange={(event) => setSettings({ transparency: Number(event.target.value) })}
              />
              <span className="popover__value">{Math.round(settings.transparency * 100)}%</span>
            </label>
            <label className="popover__row">
              <span>{lang === 'ru' ? 'Размер' : 'Size'}</span>
              <input
                type="range"
                min={0.6}
                max={2}
                step={0.05}
                value={settings.scale}
                onChange={(event) => setSettings({ scale: Number(event.target.value) })}
              />
              <span className="popover__value">{Math.round(settings.scale * 100)}%</span>
            </label>
            <div className="popover__row popover__row--buttons">
              <span>{lang === 'ru' ? 'Тема' : 'Theme'}</span>
              <div className="mini-seg">
                {THEMES.map((theme) => (
                  <button
                    key={theme}
                    type="button"
                    className={settings.theme === theme ? 'is-active' : ''}
                    onClick={() => setSettings({ theme }, true)}
                    title={THEME_LABELS[theme][lang]}
                  >
                    {theme === 'dark' ? <Icon name="moon" size={13} /> : theme === 'light' ? <Icon name="sun" size={13} /> : <Icon name="monitor" size={13} />}
                  </button>
                ))}
              </div>
            </div>
            <div className="popover__row popover__row--buttons">
              <span>{lang === 'ru' ? 'Клавиатура' : 'Keyboard'}</span>
              <div className="mini-seg mini-seg--text">
                {DENSITIES.map((density) => (
                  <button
                    key={density}
                    type="button"
                    className={settings.density === density ? 'is-active' : ''}
                    onClick={() => setSettings({ density }, true)}
                  >
                    {density === 'compact' ? (lang === 'ru' ? 'Компакт' : 'Compact') : lang === 'ru' ? 'Полная' : 'Full'}
                  </button>
                ))}
              </div>
            </div>
            <button type="button" className="popover__link" onClick={() => api.openSettings()}>
              <Icon name="settings" size={13} />
              {lang === 'ru' ? 'Все настройки' : 'All settings'}
            </button>
          </div>
        ) : null}
      </div>

      <button
        type="button"
        className="toolbar__btn no-drag"
        onClick={() => api.openSettings()}
        title={lang === 'ru' ? 'Настройки' : 'Settings'}
        aria-label="Settings"
      >
        <Icon name="settings" size={15} />
      </button>

      <button
        type="button"
        className="toolbar__btn no-drag"
        onClick={() => api.hideOverlay()}
        title={lang === 'ru' ? `Скрыть (${settings.globalShortcut})` : `Hide (${settings.globalShortcut})`}
        aria-label="Hide keyboard"
      >
        <Icon name="eyeOff" size={15} />
      </button>
    </div>
  );
}
