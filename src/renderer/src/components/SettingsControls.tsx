import { useEffect, useRef, useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { api } from '../bridge';
import { FINGERS, PALETTES, paletteColors } from '@shared/fingers';
import type { FingerId, PaletteId } from '@shared/types';
import { setSettings, useSettings } from '../store/settings';
import { Icon } from './Icon';

/* ------------------------------------------------------------------ */
/* Layout primitives                                                   */
/* ------------------------------------------------------------------ */

export function Card({
  title,
  hint,
  children
}: {
  title?: string;
  hint?: string;
  children: ReactNode;
}): ReactElement {
  return (
    <div className="card">
      {title ? <div className="card__title">{title}</div> : null}
      {hint ? <p className="card__hint">{hint}</p> : null}
      {children}
    </div>
  );
}

export function Row({
  title,
  desc,
  children,
  stack
}: {
  title: string;
  desc?: string;
  children: ReactNode;
  stack?: boolean;
}): ReactElement {
  return (
    <div className={`row${stack ? ' row--stack' : ''}`}>
      <div className="row__text">
        <span className="row__title">{title}</span>
        {desc ? <span className="row__desc">{desc}</span> : null}
      </div>
      <div className="row__control">{children}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Controls                                                            */
/* ------------------------------------------------------------------ */

export function Switch({
  checked,
  onChange,
  label
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}): ReactElement {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className="switch"
      onClick={() => onChange(!checked)}
    />
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  wide
}: {
  value: T;
  options: Array<{ value: T; label: string; title?: string }>;
  onChange: (next: T) => void;
  wide?: boolean;
}): ReactElement {
  return (
    <div className={`segmented${wide ? ' segmented--wide' : ''}`} role="group">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={value === option.value ? 'is-active' : ''}
          title={option.title}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Slider({
  value,
  min,
  max,
  step,
  onChange,
  format
}: {
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (next: number) => void;
  format?: (value: number) => string;
}): ReactElement {
  return (
    <div className="slider">
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <span className="slider__value">{format ? format(value) : String(value)}</span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Global shortcut recorder                                            */
/* ------------------------------------------------------------------ */

const MODIFIER_KEYS = new Set(['Control', 'Shift', 'Alt', 'Meta', 'AltGraph']);

function acceleratorFromEvent(event: KeyboardEvent): string | null {
  if (MODIFIER_KEYS.has(event.key)) return null;
  const parts: string[] = [];
  if (event.ctrlKey) parts.push('Control');
  if (event.altKey) parts.push('Alt');
  if (event.shiftKey) parts.push('Shift');
  if (event.metaKey) parts.push('Super');

  const key = event.key;
  let name: string | null = null;
  if (/^[a-zA-Z]$/.test(key)) name = key.toUpperCase();
  else if (/^[0-9]$/.test(key)) name = key;
  else if (/^F([1-9]|1[0-9]|2[0-4])$/.test(key)) name = key;
  else if (key === ' ') name = 'Space';
  else if (key === 'ArrowUp') name = 'Up';
  else if (key === 'ArrowDown') name = 'Down';
  else if (key === 'ArrowLeft') name = 'Left';
  else if (key === 'ArrowRight') name = 'Right';
  else if (key === 'Escape') name = 'Escape';
  else if (key === 'Tab') name = 'Tab';
  else if (key === 'Enter') name = 'Return';
  else if (key === 'Home' || key === 'End' || key === 'PageUp' || key === 'PageDown' || key === 'Insert' || key === 'Delete') name = key;
  else if (key.length === 1 && /[^a-zA-Z0-9]/.test(key)) name = key;

  if (!name) return null;
  if (parts.length === 0) return null;
  return [...parts, name].join('+');
}

function prettyAccelerator(value: string): string {
  return value
    .replace(/Control/g, 'Ctrl')
    .replace(/Super/g, 'Win')
    .replace(/Return/g, 'Enter');
}

export function ShortcutField(): ReactElement {
  const settings = useSettings();
  const ru = settings.language === 'ru';
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!recording) return;
    const onKey = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopPropagation();
      if (event.key === 'Escape') {
        setRecording(false);
        return;
      }
      const accelerator = acceleratorFromEvent(event);
      if (!accelerator) {
        setError(
          ru
            ? 'Удерживайте Ctrl, Alt или Win и нажмите другую клавишу.'
            : 'Hold Ctrl, Alt or Win and press another key.'
        );
        return;
      }
      setRecording(false);
      setBusy(true);
      void api
        .setShortcut(accelerator)
        .then((result) => {
          if (result.ok) {
            setSettings({ globalShortcut: accelerator }, true);
            setError(null);
          } else {
            setError(
              result.error ??
                (ru
                  ? 'Это сочетание не удалось зарегистрировать.'
                  : 'That shortcut could not be registered.')
            );
          }
        })
        .finally(() => setBusy(false));
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [recording, ru]);

  return (
    <div className="shortcut">
      <button
        ref={buttonRef}
        type="button"
        className={`shortcut__value${recording ? ' is-recording' : ''}`}
        onClick={() => {
          setRecording((value) => !value);
          setError(null);
        }}
        title={
          ru ? 'Нажмите, затем введите новое сочетание' : 'Click, then press a new combination'
        }
      >
        {recording
          ? ru
            ? 'Нажмите клавиши…'
            : 'Press keys…'
          : prettyAccelerator(settings.globalShortcut)}
      </button>
      {busy ? (
        <span className="shortcut__error">{ru ? 'Проверка…' : 'Checking…'}</span>
      ) : null}
      {error && !busy ? <span className="shortcut__error">{error}</span> : null}
      {!error && !busy ? (
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          onClick={() => {
            setBusy(true);
            void api
              .setShortcut('Control+Alt+K')
              .then((result) => {
                if (result.ok) {
                  setSettings({ globalShortcut: 'Control+Alt+K' }, true);
                  setError(null);
                } else {
                  setError(result.error ?? (ru ? 'Недоступно' : 'Unavailable'));
                }
              })
              .finally(() => setBusy(false));
          }}
        >
          {ru ? 'Сбросить' : 'Reset'}
        </button>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Colour editor                                                       */
/* ------------------------------------------------------------------ */

const PALETTE_NAMES: Record<PaletteId, { en: string; ru: string }> = {
  classic: { en: 'Classic', ru: 'Классика' },
  vivid: { en: 'Vivid', ru: 'Яркая' },
  pastel: { en: 'Pastel', ru: 'Пастель' },
  custom: { en: 'Custom', ru: 'Своя' }
};

export function PalettePicker(): ReactElement {
  const settings = useSettings();
  const lang = settings.language;
  const palettes: PaletteId[] = ['classic', 'vivid', 'pastel', 'custom'];

  return (
    <div className="palette-grid">
      {palettes.map((palette) => {
        const colors = paletteColors(palette, settings.customFingerColors);
        return (
          <button
            key={palette}
            type="button"
            className={`palette${settings.palette === palette ? ' is-active' : ''}`}
            onClick={() => {
              if (palette === 'custom') {
                setSettings({
                  palette,
                  customFingerColors: paletteColors(settings.palette, settings.customFingerColors)
                });
              } else {
                setSettings({ palette });
              }
            }}
          >
            <span className="palette__strip" aria-hidden="true">
              {FINGERS.map((finger) => (
                <span key={finger.id} style={{ background: colors[finger.id] }} />
              ))}
            </span>
            <span className="palette__name">{PALETTE_NAMES[palette][lang]}</span>
            <span className="palette__meta">
              {palette === 'custom'
                ? lang === 'ru'
                  ? 'Свои цвета'
                  : 'Your own colours'
                : lang === 'ru'
                  ? '9 цветов'
                  : '9 colours'}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function ColorGrid(): ReactElement {
  const settings = useSettings();
  const lang = settings.language;
  const current = paletteColors(settings.palette, settings.customFingerColors);

  const update = (finger: FingerId, color: string) => {
    const next = { ...current, [finger]: color } as Record<FingerId, string>;
    setSettings({ palette: 'custom', customFingerColors: next });
  };

  return (
    <div className="colors">
      {FINGERS.map((finger) => (
        <label key={finger.id} className="color" data-active={settings.palette === 'custom' ? '1' : undefined}>
          <span className="color__swatch" style={{ background: current[finger.id] }}>
            <input
              type="color"
              value={current[finger.id]}
              aria-label={lang === 'ru' ? finger.nameRu : finger.nameEn}
              onChange={(event) => update(finger.id, event.target.value)}
            />
          </span>
          <span className="color__meta">
            <span className="color__name">{lang === 'ru' ? finger.nameRu : finger.nameEn}</span>
            <span className="color__hex">{current[finger.id]}</span>
          </span>
        </label>
      ))}
    </div>
  );
}

export function PaletteSummary(): ReactElement {
  const settings = useSettings();
  const colors = paletteColors(settings.palette, settings.customFingerColors);
  return (
    <div className="palette__strip" aria-hidden="true" style={{ height: 8, gap: 3, width: 108 }}>
      {FINGERS.map((finger) => (
        <span key={finger.id} style={{ background: colors[finger.id], borderRadius: 2, flex: 1 }} />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Misc                                                                */
/* ------------------------------------------------------------------ */

export function Hint({
  children,
  warn
}: {
  children: ReactNode;
  warn?: boolean;
}): ReactElement {
  return (
    <div className={`hint${warn ? ' hint--warn' : ''}`}>
      <Icon name={warn ? 'alert' : 'info'} size={13} />
      <span>{children}</span>
    </div>
  );
}
