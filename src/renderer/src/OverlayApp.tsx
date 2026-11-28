import { useEffect, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, ReactElement } from 'react';
import { api } from './bridge';
import { useSettings, initSettings } from './store/settings';
import { useDesktopFeed, useDomKeyCapture, useNow } from './hooks/useDesktop';
import { CODE_TO_FINGER } from '@shared/fingers';
import { currentExpectedKey, stats, useTraining } from './store/training';
import { useRuntime } from './store/runtime';
import { Toolbar } from './components/Toolbar';
import { Keyboard } from './components/Keyboard';
import { Legend } from './components/Legend';
import { TrainingPanel } from './components/TrainingPanel';
import { Icon } from './components/Icon';
import type { ResizeEdge } from '@shared/ipc';

function ResizeHandle(): ReactElement {
  const start = (edge: ResizeEdge) => (event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    api.beginResize(edge);
    const end = () => {
      api.endResize();
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
    };
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  };

  return (
    <>
      <div className="resize resize--se" onPointerDown={start('se')} title="Resize" />
      <div className="resize resize--e" onPointerDown={start('e')} />
      <div className="resize resize--s" onPointerDown={start('s')} />
      <div className="resize resize--w" onPointerDown={start('w')} />
      <div className="resize resize--n" onPointerDown={start('n')} />
      <div className="resize resize--sw" onPointerDown={start('sw')} />
      <div className="resize resize--ne" onPointerDown={start('ne')} />
      <div className="resize resize--nw" onPointerDown={start('nw')} />
    </>
  );
}

function Onboarding(): ReactElement | null {
  const settings = useSettings();
  const [dismissed, setDismissed] = useState(false);
  if (settings.onboardingDone || dismissed) return null;
  return (
    <div className="onboarding">
      <div className="onboarding__icon">
        <Icon name="sparkles" size={18} />
      </div>
      <div className="onboarding__body">
        <strong>{settings.language === 'ru' ? 'Клавиатура готова' : 'Your keyboard is ready'}</strong>
        <span>
          {settings.language === 'ru'
            ? `Перетащите за ручку, измените размер за угол. Скрыть — ${settings.globalShortcut}.`
            : `Drag by the grip, resize from any corner. Hide with ${settings.globalShortcut}.`}
        </span>
      </div>
      <button
        type="button"
        className="onboarding__close"
        aria-label="Dismiss"
        onClick={() => {
          setDismissed(true);
          void api.setSettings({ onboardingDone: true });
        }}
      >
        <Icon name="close" size={13} />
      </button>
    </div>
  );
}

export function OverlayApp(): ReactElement {
  const settings = useSettings();
  const training = useTraining();
  const runtime = useRuntime();
  const [ready, setReady] = useState(false);
  const now = useNow(500, training.active);

  useDesktopFeed(true);
  useDomKeyCapture(runtime.status?.hook.running === false);

  useEffect(() => {
    void initSettings().then(() => setReady(true));
  }, []);

  useEffect(() => {
    document.body.dataset.window = 'overlay';
  }, []);

  if (!ready) return <div className="overlay overlay--loading" />;

  const minimal = settings.vizMode === 'minimal';
  const showTraining =
    settings.showTrainingPanel &&
    !minimal &&
    (settings.vizMode === 'training' || settings.vizMode === 'combined' || training.active || training.completed);
  const showLegend = settings.showLegend && !minimal;

  const target = training.active || training.completed ? currentExpectedKey() : null;
  const targetFinger = target ? (CODE_TO_FINGER[target.code] ?? null) : null;

  return (
    <div
      className="overlay"
      data-viz={settings.vizMode}
      data-density={settings.density}
      data-minimal={minimal ? '1' : undefined}
    >
      {settings.showToolbar ? <Toolbar /> : null}
      <Onboarding />
      {showTraining ? <TrainingPanel /> : null}
      <Keyboard target={target} />
      {showLegend ? <Legend active={targetFinger} /> : null}
      <ResizeHandle />
      <span className="sr-only" aria-live="polite">
        {training.active && target
          ? `Next key ${target.char}, finger ${targetFinger ?? 'thumb'}, WPM ${stats(now).wpm}`
          : ''}
      </span>
    </div>
  );
}
