import { useEffect, useMemo, useState } from 'react';
import type { ReactElement } from 'react';
import { api } from './bridge';
import { initSettings, setSettings, useSettings } from './store/settings';
import { initRuntime, refreshDiagnostics, useRuntime } from './store/runtime';
import { useDomKeyCapture } from './hooks/useDesktop';
import { Icon, type IconName } from './components/Icon';
import { Keyboard } from './components/Keyboard';
import {
  Card,
  ColorGrid,
  Hint,
  PalettePicker,
  Row,
  Segmented,
  ShortcutField,
  Slider,
  Switch
} from './components/SettingsControls';
import { CATEGORY_LABELS, DIFFICULTY_LABELS, MODE_LABELS, THEME_LABELS } from './lib/labels';
import type {
  Density,
  Difficulty,
  ExerciseCategory,
  Lang,
  ThemeMode,
  VizMode
} from '@shared/types';

type SectionId = 'general' | 'appearance' | 'colors' | 'behavior' | 'training' | 'privacy' | 'about';

const SECTIONS: Array<{ id: SectionId; en: string; ru: string; icon: IconName }> = [
  { id: 'general', en: 'General', ru: 'Общие', icon: 'sliders' },
  { id: 'appearance', en: 'Appearance', ru: 'Вид', icon: 'eye' },
  { id: 'colors', en: 'Finger colours', ru: 'Цвета пальцев', icon: 'palette' },
  { id: 'behavior', en: 'Behaviour', ru: 'Поведение', icon: 'pin' },
  { id: 'training', en: 'Training', ru: 'Тренировка', icon: 'target' },
  { id: 'privacy', en: 'Privacy', ru: 'Приватность', icon: 'lock' },
  { id: 'about', en: 'About', ru: 'О программе', icon: 'info' }
];

const VIZ_MODES: VizMode[] = ['guidance', 'live', 'training', 'combined', 'minimal'];
const THEMES: ThemeMode[] = ['dark', 'light', 'system'];
const DENSITIES: Density[] = ['compact', 'full'];
const DIFFICULTIES: Difficulty[] = ['beginner', 'intermediate', 'advanced'];
const CATEGORIES: ExerciseCategory[] = [
  'home',
  'upper',
  'lower',
  'numbers',
  'punctuation',
  'full',
  'fingers',
  'custom'
];

function TitleBar(): ReactElement {
  return (
    <header className="titlebar">
      <div className="titlebar__brand">
        <span className="titlebar__logo">
          <Icon name="keyboard" size={15} />
        </span>
        Shtomina
        <span className="titlebar__sub">Settings</span>
      </div>
      <div className="titlebar__spacer" />
      <div className="titlebar__actions">
        <button type="button" className="titlebar__btn" aria-label="Minimize" onClick={() => api.windowControl('minimize')}>
          <Icon name="minimize" size={15} />
        </button>
        <button type="button" className="titlebar__btn" aria-label="Maximize" onClick={() => api.windowControl('maximize')}>
          <Icon name="maximize" size={13} />
        </button>
        <button
          type="button"
          className="titlebar__btn titlebar__btn--close"
          aria-label="Close"
          onClick={() => api.windowControl('close')}
        >
          <Icon name="close" size={15} />
        </button>
      </div>
    </header>
  );
}

function GeneralSection(): ReactElement {
  const settings = useSettings();
  const lang = settings.language;
  const ru = lang === 'ru';

  return (
    <>
      <div className="section-head">
        <h1>{ru ? 'Общие настройки' : 'General'}</h1>
        <p>
          {ru
            ? 'Язык раскладки, режим отображения и плотность клавиатуры. Все изменения применяются сразу и сохраняются автоматически.'
            : 'Layout language, display mode and keyboard density. Every change applies immediately and is saved automatically.'}
        </p>
      </div>

      <Card title={ru ? 'Раскладка' : 'Layout'}>
        <Row
          title={ru ? 'Язык клавиатуры' : 'Keyboard language'}
          desc={ru ? 'QWERTY для английского, ЙЦУКЕН для русского.' : 'QWERTY for English, ЙЦУКЕН for Russian.'}
        >
          <Segmented<Lang>
            value={settings.language}
            onChange={(value) => setSettings({ language: value }, true)}
            options={[
              { value: 'en', label: 'EN · QWERTY' },
              { value: 'ru', label: 'RU · ЙЦУКЕН' }
            ]}
          />
        </Row>
        <Row
          title={ru ? 'Следить за раскладкой Windows' : 'Follow the Windows layout'}
          desc={
            ru
              ? 'Автоматически переключает подписи, когда вы меняете раскладку в системе.'
              : 'Automatically switches captions when you change the layout in Windows.'
          }
        >
          <Switch
            checked={settings.autoDetectLayout}
            onChange={(value) => setSettings({ autoDetectLayout: value }, true)}
            label="Automatic layout detection"
          />
        </Row>
      </Card>

      <Card title={ru ? 'Режим отображения' : 'Display mode'}>
        <div className="segmented segmented--wide" role="group" style={{ margin: '6px 0 12px' }}>
          {VIZ_MODES.map((mode) => (
            <button
              key={mode}
              type="button"
              className={settings.vizMode === mode ? 'is-active' : ''}
              onClick={() => setSettings({ vizMode: mode }, true)}
            >
              {MODE_LABELS[mode][lang]}
            </button>
          ))}
        </div>
        <p className="card__hint" style={{ marginBottom: 10 }}>
          {ru ? MODE_LABELS[settings.vizMode].hintRu : MODE_LABELS[settings.vizMode].hintEn}
        </p>
        <Row
          title={ru ? 'Плотность' : 'Density'}
          desc={ru ? 'Компактная скрывает дополнительные подписи.' : 'Compact hides secondary key captions.'}
        >
          <Segmented<Density>
            value={settings.density}
            onChange={(value) => setSettings({ density: value }, true)}
            options={[
              { value: 'compact', label: ru ? 'Компактная' : 'Compact' },
              { value: 'full', label: ru ? 'Полная' : 'Full' }
            ]}
          />
        </Row>
        <Row
          title={ru ? 'Подписи клавиш' : 'Key captions'}
          desc={ru ? 'Показывать буквы и символы на клавишах.' : 'Show letters and symbols on the keys.'}
        >
          <Switch
            checked={settings.showKeyLabels}
            onChange={(value) => setSettings({ showKeyLabels: value }, true)}
            label="Key captions"
          />
        </Row>
        <Row
          title={ru ? 'Подписи пальцев' : 'Finger labels'}
          desc={ru ? 'Короткие метки LP/LR/… на каждой клавише.' : 'Short LP/LR/… badges on each key.'}
        >
          <Switch
            checked={settings.showFingerLabels}
            onChange={(value) => setSettings({ showFingerLabels: value }, true)}
            label="Finger labels"
          />
        </Row>
      </Card>
    </>
  );
}

function AppearanceSection(): ReactElement {
  const settings = useSettings();
  const lang = settings.language;
  const ru = lang === 'ru';

  return (
    <>
      <div className="section-head">
        <h1>{ru ? 'Внешний вид' : 'Appearance'}</h1>
        <p>
          {ru
            ? 'Прозрачность, масштаб, тема и анимации. Оверлей не забирает фокус, поэтому печатать можно в любом приложении.'
            : 'Transparency, scale, theme and animations. The overlay never takes focus, so you can keep typing in any app.'}
        </p>
      </div>

      <Card title={ru ? 'Оформление' : 'Theme'}>
        <Row title={ru ? 'Тема' : 'Colour theme'}>
          <Segmented<ThemeMode>
            value={settings.theme}
            onChange={(value) => setSettings({ theme: value }, true)}
            options={THEMES.map((theme) => ({
              value: theme,
              label:
                theme === 'dark'
                  ? ru
                    ? 'Тёмная'
                    : 'Dark'
                  : theme === 'light'
                    ? ru
                      ? 'Светлая'
                      : 'Light'
                    : ru
                      ? 'Системная'
                      : 'System',
              title: THEME_LABELS[theme][lang]
            }))}
          />
        </Row>
        <Row
          title={ru ? 'Прозрачность фона' : 'Background transparency'}
          desc={ru ? 'Текст остаётся чётким при любой прозрачности.' : 'Text stays crisp at every transparency level.'}
        >
          <Slider
            value={settings.transparency}
            min={0.35}
            max={1}
            step={0.01}
            onChange={(value) => setSettings({ transparency: value })}
            format={(value) => `${Math.round(value * 100)}%`}
          />
        </Row>
        <Row
          title={ru ? 'Масштаб' : 'Scale'}
          desc={ru ? 'Размер окна подстраивается под масштаб.' : 'The window size follows the scale.'}
        >
          <Slider
            value={settings.scale}
            min={0.6}
            max={2}
            step={0.05}
            onChange={(value) => setSettings({ scale: value })}
            format={(value) => `${Math.round(value * 100)}%`}
          />
        </Row>
        <Row
          title={ru ? 'Размытие подложки' : 'Backdrop blur'}
          desc={ru ? 'Мягкое размытие содержимого за оверлеем.' : 'Soft blur of the content behind the overlay.'}
        >
          <Switch checked={settings.blur} onChange={(value) => setSettings({ blur: value }, true)} label="Blur" />
        </Row>
      </Card>

      <Card title={ru ? 'Панели' : 'Panels'}>
        <Row title={ru ? 'Панель инструментов' : 'Toolbar'}>
          <Switch
            checked={settings.showToolbar}
            onChange={(value) => setSettings({ showToolbar: value }, true)}
            label="Toolbar"
          />
        </Row>
        <Row title={ru ? 'Панель тренировки' : 'Training panel'}>
          <Switch
            checked={settings.showTrainingPanel}
            onChange={(value) => setSettings({ showTrainingPanel: value }, true)}
            label="Training panel"
          />
        </Row>
        <Row title={ru ? 'Легенда пальцев' : 'Finger legend'}>
          <Switch
            checked={settings.showLegend}
            onChange={(value) => setSettings({ showLegend: value }, true)}
            label="Legend"
          />
        </Row>
        <Row
          title={ru ? 'Подсветка основного ряда' : 'Home row highlight'}
          desc={ru ? 'ASDF · JKL; и ФЫВА · ОЛДЖ.' : 'ASDF · JKL; and ФЫВА · ОЛДЖ.'}
        >
          <Switch
            checked={settings.highlightHomeRow}
            onChange={(value) => setSettings({ highlightHomeRow: value }, true)}
            label="Home row highlight"
          />
        </Row>
      </Card>

      <Card title={ru ? 'Блоки клавиатуры' : 'Keyboard blocks'}>
        <Row title={ru ? 'Ряд функциональных клавиш' : 'Function row'}>
          <Switch
            checked={settings.showFunctionKeys}
            onChange={(value) => setSettings({ showFunctionKeys: value }, true)}
            label="Function row"
          />
        </Row>
        <Row title={ru ? 'Блок навигации' : 'Navigation cluster'}>
          <Switch
            checked={settings.showNavCluster}
            onChange={(value) => setSettings({ showNavCluster: value }, true)}
            label="Navigation cluster"
          />
        </Row>
        <Row title={ru ? 'Цифровой блок' : 'Numeric keypad'}>
          <Switch
            checked={settings.showNumpad}
            onChange={(value) => setSettings({ showNumpad: value }, true)}
            label="Numeric keypad"
          />
        </Row>
      </Card>

      <Card title={ru ? 'Анимации' : 'Animations'}>
        <Row title={ru ? 'Скорость' : 'Speed'}>
          <Segmented
            value={settings.animationSpeed}
            onChange={(value) => setSettings({ animationSpeed: value }, true)}
            options={[
              { value: 'slow', label: ru ? 'Медленно' : 'Slow' },
              { value: 'normal', label: ru ? 'Обычно' : 'Normal' },
              { value: 'fast', label: ru ? 'Быстро' : 'Fast' }
            ]}
          />
        </Row>
        <Row
          title={ru ? 'Интенсивность' : 'Intensity'}
          desc={ru ? 'Сила свечения и подсветки.' : 'Glow and highlight strength.'}
        >
          <Slider
            value={settings.animationIntensity}
            min={0}
            max={1}
            step={0.05}
            onChange={(value) => setSettings({ animationIntensity: value })}
            format={(value) => `${Math.round(value * 100)}%`}
          />
        </Row>
      </Card>

      <Card title={ru ? 'Предпросмотр' : 'Live preview'}>
        <div className="preview-box">
          <div className="preview-box__head">
            <Icon name="keyboard" size={13} />
            <strong>{ru ? 'Клавиатура' : 'Keyboard'}</strong>
            <span>{ru ? 'нажмите любую клавишу' : 'press any key'}</span>
          </div>
          <div className="preview-kbd">
            <Keyboard preview />
          </div>
        </div>
      </Card>
    </>
  );
}

function ColorsSection(): ReactElement {
  const settings = useSettings();
  const ru = settings.language === 'ru';
  return (
    <>
      <div className="section-head">
        <h1>{ru ? 'Цвета пальцев' : 'Finger colours'}</h1>
        <p>
          {ru
            ? 'Слева направо: мизинец — красный, безымянный — оранжевый, средний — жёлтый, указательный — зелёный. Справа зеркально: указательный — голубой, средний — синий, безымянный — фиолетовый, мизинец — розовый. Большие пальцы — нейтральные.'
            : 'Left to right: pinky red, ring orange, middle yellow, index green. Mirrored on the right: index cyan, middle blue, ring purple, pinky magenta. Thumbs are neutral.'}
        </p>
      </div>

      <Card title={ru ? 'Палитра' : 'Palette'}>
        <PalettePicker />
      </Card>

      <Card
        title={ru ? 'Свои цвета' : 'Custom colours'}
        hint={ru ? 'Изменение любого цвета включает свою палитру.' : 'Changing any colour switches to the custom palette.'}
      >
        <ColorGrid />
      </Card>

      <Card title={ru ? 'Предпросмотр' : 'Preview'}>
        <div className="preview-kbd" style={{ height: 190 }}>
          <Keyboard preview />
        </div>
      </Card>
    </>
  );
}

function BehaviorSection(): ReactElement {
  const settings = useSettings();
  const ru = settings.language === 'ru';
  return (
    <>
      <div className="section-head">
        <h1>{ru ? 'Поведение окна' : 'Window behaviour'}</h1>
        <p>
          {ru
            ? 'Оверлей всегда поверх других окон, не активируется при клике и не мешает печати. Положение и размер запоминаются.'
            : 'The overlay stays above other windows, never activates on click and never interferes with typing. Position and size are remembered.'}
        </p>
      </div>

      <Card title={ru ? 'Окно' : 'Window'}>
        <Row
          title={ru ? 'Поверх всех окон' : 'Always on top'}
          desc={ru ? 'Держать клавиатуру выше остальных окон.' : 'Keep the keyboard above every other window.'}
        >
          <Switch
            checked={settings.alwaysOnTop}
            onChange={(value) => setSettings({ alwaysOnTop: value }, true)}
            label="Always on top"
          />
        </Row>
        <Row
          title={ru ? 'Сквозные клики' : 'Click-through'}
          desc={
            ru
              ? 'Клики проходят в приложение под оверлеем. Отключение — Ctrl+Alt+L или меню в трее.'
              : 'Clicks pass to the app underneath. Turn off with Ctrl+Alt+L or the tray menu.'
          }
        >
          <Switch
            checked={settings.clickThrough}
            onChange={(value) => setSettings({ clickThrough: value }, true)}
            label="Click-through"
          />
        </Row>
        <Row
          title={ru ? 'Сворачивать в трей' : 'Minimise to tray'}
          desc={ru ? 'Приложение продолжает работать без окон.' : 'The app keeps running with no windows.'}
        >
          <Switch
            checked={settings.minimizeToTray}
            onChange={(value) => setSettings({ minimizeToTray: value }, true)}
            label="Minimise to tray"
          />
        </Row>
        <Row
          title={ru ? 'Показывать при запуске' : 'Show on startup'}
          desc={ru ? 'Открывать клавиатуру сразу после входа в систему.' : 'Open the keyboard right after sign-in.'}
        >
          <Switch
            checked={settings.showOnStartup}
            onChange={(value) => setSettings({ showOnStartup: value }, true)}
            label="Show on startup"
          />
        </Row>
        <Row
          title={ru ? 'Запускать с Windows' : 'Start with Windows'}
          desc={ru ? 'Автозапуск при входе в систему.' : 'Launch automatically when you sign in.'}
        >
          <Switch
            checked={settings.startAtLogin}
            onChange={(value) => setSettings({ startAtLogin: value }, true)}
            label="Start with Windows"
          />
        </Row>
      </Card>

      <Card title={ru ? 'Глобальная горячая клавиша' : 'Global shortcut'}>
        <Row
          title={ru ? 'Показать / скрыть клавиатуру' : 'Show / hide keyboard'}
          desc={ru ? 'Работает в любом приложении.' : 'Works in every application.'}
        >
          <ShortcutField />
        </Row>
        <div style={{ paddingBottom: 12 }}>
          <Hint>
            {ru
              ? 'Сквозные клики включаются и выключаются по Ctrl+Alt+L. Если сочетание занято другой программой, будет предложено запасное.'
              : 'Click-through toggles with Ctrl+Alt+L. If a combination is already taken, a fallback is offered.'}
          </Hint>
        </div>
      </Card>

      <Card title={ru ? 'Положение' : 'Position'}>
        <div className="actions" style={{ paddingTop: 12 }}>
          <button
            type="button"
            className="btn"
            onClick={() => {
              void api.setSettings({ overlayBounds: null });
              api.notify({
                title: ru ? 'Положение сброшено' : 'Position reset',
                body: ru ? 'Клавиатура вернётся к нижнему краю экрана.' : 'The keyboard will return to the bottom of the screen.'
              });
            }}
          >
            <Icon name="monitor" size={13} />
            {ru ? 'Сбросить положение и размер' : 'Reset position and size'}
          </button>
        </div>
        <div style={{ paddingBottom: 12 }}>
          <Hint>
            {ru
              ? 'Перетаскивайте клавиатуру за ручку слева вверху, меняйте размер за любой край или угол.'
              : 'Drag the keyboard by the grip at the top left, resize it from any edge or corner.'}
          </Hint>
        </div>
      </Card>
    </>
  );
}

function TrainingSection(): ReactElement {
  const settings = useSettings();
  const ru = settings.language === 'ru';
  const trainLang = settings.trainingLanguage;
  const customText = trainLang === 'ru' ? settings.customTextRu : settings.customTextEn;
  const [started, setStarted] = useState(false);

  useEffect(() => {
    let active = true;
    void api.getTrainingState().then((value) => {
      if (active) setStarted(value);
    });
    const off = api.onTrainingState((value) => setStarted(value));
    return () => {
      active = false;
      off();
    };
  }, []);

  const startTraining = () => {
    const options = {
      lang: settings.trainingLanguage,
      category: settings.trainingCategory,
      difficulty: settings.difficulty
    };
    // The overlay owns the live session; the settings window only asks it to start.
    api.commandOverlay({ type: 'training:start', options });
    setStarted(true);
    api.showOverlay();
    api.windowControl('minimize');
  };

  const stopTraining = () => {
    api.commandOverlay({ type: 'training:stop' });
    setStarted(false);
  };

  return (
    <>
      <div className="section-head">
        <h1>{ru ? 'Тренировка' : 'Training'}</h1>
        <p>
          {ru
            ? 'Упражнения для слепой печати на английском и русском. Тренажёр подсвечивает следующую клавишу, палец и руку, считает скорость, точность и ошибки.'
            : 'Touch typing exercises in English and Russian. The trainer highlights the next key, finger and hand, and tracks speed, accuracy and errors.'}
        </p>
      </div>

      <Card title={ru ? 'Упражнение по умолчанию' : 'Default exercise'}>
        <Row title={ru ? 'Язык упражнения' : 'Exercise language'}>
          <Segmented<Lang>
            value={settings.trainingLanguage}
            onChange={(value) => setSettings({ trainingLanguage: value }, true)}
            options={[
              { value: 'en', label: 'English' },
              { value: 'ru', label: 'Русский' }
            ]}
          />
        </Row>
        <Row title={ru ? 'Категория' : 'Category'}>
          <select
            className="input"
            style={{ width: 190 }}
            value={settings.trainingCategory}
            onChange={(event) =>
              setSettings({ trainingCategory: event.target.value as ExerciseCategory }, true)
            }
          >
            {CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {CATEGORY_LABELS[category][settings.language]}
              </option>
            ))}
          </select>
        </Row>
        <Row title={ru ? 'Сложность' : 'Difficulty'}>
          <Segmented<Difficulty>
            value={settings.difficulty}
            onChange={(value) => setSettings({ difficulty: value }, true)}
            options={DIFFICULTIES.map((difficulty) => ({
              value: difficulty,
              label: DIFFICULTY_LABELS[difficulty][settings.language]
            }))}
          />
        </Row>
        <div className="actions" style={{ paddingTop: 12 }}>
          <button type="button" className="btn btn--primary" onClick={startTraining}>
            <Icon name="play" size={13} />
            {ru ? 'Начать тренировку' : 'Start training'}
          </button>
          {started ? (
            <button type="button" className="btn" onClick={stopTraining}>
              <Icon name="stop" size={13} />
              {ru ? 'Остановить' : 'Stop'}
            </button>
          ) : null}
        </div>
      </Card>

      <Card
        title={ru ? 'Свой текст' : 'Custom text'}
        hint={
          ru
            ? 'Используется для упражнения «Свой текст» на выбранном языке упражнения. Символы, которых нет в раскладке, пропускаются автоматически.'
            : 'Used by the “Custom text” exercise for the selected exercise language. Characters that are not on the layout are skipped automatically.'
        }
      >
        <textarea
          className="textarea"
          spellCheck={false}
          value={customText}
          onChange={(event) =>
            setSettings(
              trainLang === 'ru'
                ? { customTextRu: event.target.value }
                : { customTextEn: event.target.value }
            )
          }
        />
        <div style={{ padding: '8px 0 12px' }}>
          <Hint>
            {ru
              ? `Длина: ${customText.length} символов.`
              : `${customText.length} characters.`}
          </Hint>
        </div>
      </Card>
    </>
  );
}

function PrivacySection(): ReactElement {
  const settings = useSettings();
  const ru = settings.language === 'ru';
  const runtime = useRuntime();

  return (
    <>
      <div className="section-head">
        <h1>{ru ? 'Приватность' : 'Privacy'}</h1>
        <p>
          {ru
            ? 'Клавиатура наблюдает за физическими клавишами только для подсветки. Введённый текст никогда не сохраняется, не логируется и не отправляется в сеть.'
            : 'The keyboard observes physical keys only to draw the highlight. Typed text is never stored, logged or sent over the network.'}
        </p>
      </div>

      <Card title={ru ? 'Что происходит с данными' : 'What happens to your data'}>
        <div style={{ padding: '10px 0 14px', display: 'grid', gap: 8 }}>
          <Hint>
            {ru
              ? 'Глобальный хук получает только скан-коды, модификаторы и состояние Caps Lock. Символы вычисляются в памяти для подсветки и сразу забываются.'
              : 'The global hook receives only scan codes, modifiers and Caps Lock state. Characters are derived in memory for highlighting and forgotten immediately.'}
          </Hint>
          <Hint>
            {ru
              ? 'Настройки хранятся локально в JSON-файле. Никакой телеметрии, аналитики и сетевых запросов нет.'
              : 'Settings live in a local JSON file. There is no telemetry, analytics or network access.'}
          </Hint>
          <Hint>
            {ru
              ? 'Тренажёр считает скорость и точность только в памяти текущей сессии.'
              : 'The trainer computes speed and accuracy only in memory for the current session.'}
          </Hint>
        </div>
      </Card>

      <Card title={ru ? 'Доступ' : 'Permissions'}>
        <div style={{ padding: '10px 0 14px' }}>
          <Hint warn={runtime.status?.hook.running === false}>
            {runtime.status?.permissions ??
              (ru
                ? 'На Windows дополнительные разрешения не требуются.'
                : 'No extra permissions are required on Windows.')}
          </Hint>
        </div>
      </Card>
    </>
  );
}

function AboutSection(): ReactElement {
  const settings = useSettings();
  const runtime = useRuntime();
  const ru = settings.language === 'ru';
  const [busy, setBusy] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    void refreshDiagnostics();
  }, []);

  const diagnostics = runtime.diagnostics;
  const hookOk = diagnostics?.hook.running ?? false;

  return (
    <>
      <div className="section-head">
        <div className="about-hero">
          <span className="about-hero__logo">
            <Icon name="keyboard" size={26} />
          </span>
          <div>
            <h1>Shtomina</h1>
            <p>
              {ru ? 'Плавающая клавиатура-подсказка' : 'Floating typing coach'} · v{diagnostics?.versions.app ?? '1.0.0'}
            </p>
          </div>
        </div>
      </div>

      <Card title={ru ? 'Диагностика' : 'Diagnostics'}>
        <div className="diag">
          <div className="diag__item">
            <span className="diag__label">{ru ? 'Глобальный хук' : 'Global hook'}</span>
            <span className="diag__value">
              <span className={`status-dot${hookOk ? ' is-ok' : ''}`} />
              {hookOk ? diagnostics?.hook.backend : (diagnostics?.hook.error ?? 'offline')}
            </span>
          </div>
          <div className="diag__item">
            <span className="diag__label">{ru ? 'Определение раскладки' : 'Layout detection'}</span>
            <span className="diag__value">
              <span className={`status-dot${diagnostics?.layoutDetector.available ? ' is-ok' : ''}`} />
              {diagnostics?.layoutDetector.backend ?? '—'}
            </span>
          </div>
          <div className="diag__item">
            <span className="diag__label">{ru ? 'Горячая клавиша' : 'Global shortcut'}</span>
            <span className="diag__value">
              <span className={`status-dot${diagnostics?.shortcut.registered ? ' is-ok' : ''}`} />
              {diagnostics?.shortcut.accelerator}
            </span>
          </div>
          <div className="diag__item">
            <span className="diag__label">Electron / Chrome / Node</span>
            <span className="diag__value">
              {diagnostics
                ? `${diagnostics.versions.electron} / ${diagnostics.versions.chrome} / ${diagnostics.versions.node}`
                : '—'}
            </span>
          </div>
          <div className="diag__item">
            <span className="diag__label">{ru ? 'Файл настроек' : 'Settings file'}</span>
            <span className="diag__value">{diagnostics?.settingsPath ?? '—'}</span>
          </div>
          <div className="diag__item">
            <span className="diag__label">{ru ? 'Неизвестные клавиши' : 'Unknown keys'}</span>
            <span className="diag__value">{diagnostics?.unknownKeys ?? 0}</span>
          </div>
        </div>
        <div className="actions" style={{ paddingBottom: 14 }}>
          <button
            type="button"
            className="btn"
            onClick={() => {
              setBusy(true);
              void refreshDiagnostics().finally(() => setBusy(false));
            }}
            disabled={busy}
          >
            <Icon name="restart" size={13} />
            {ru ? 'Обновить' : 'Refresh'}
          </button>
          <button type="button" className="btn" onClick={() => api.showOverlay()}>
            <Icon name="eye" size={13} />
            {ru ? 'Показать клавиатуру' : 'Show keyboard'}
          </button>
          <button type="button" className="btn" onClick={() => api.quit()}>
            {ru ? 'Выйти' : 'Quit app'}
          </button>
        </div>
      </Card>

      <Card title={ru ? 'Сброс' : 'Reset'}>
        <div style={{ padding: '12px 0 14px', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {confirmReset ? (
            <>
              <button
                type="button"
                className="btn btn--danger"
                onClick={() => {
                  void api.resetSettings().then(() => {
                    window.location.reload();
                  });
                }}
              >
                {ru ? 'Точно сбросить всё' : 'Yes, reset everything'}
              </button>
              <button type="button" className="btn" onClick={() => setConfirmReset(false)}>
                {ru ? 'Отмена' : 'Cancel'}
              </button>
            </>
          ) : (
            <button type="button" className="btn btn--danger" onClick={() => setConfirmReset(true)}>
              {ru ? 'Сбросить настройки' : 'Reset all settings'}
            </button>
          )}
        </div>
        <div style={{ paddingBottom: 14 }}>
          <Hint>
            {ru
              ? 'Сброс вернёт тему, положение, цвета и упражнения к значениям по умолчанию.'
              : 'Reset restores the theme, position, colours and exercises to their defaults.'}
          </Hint>
        </div>
      </Card>

      <Card title={ru ? 'Клавиши' : 'Shortcuts'}>
        <div className="kbd-tip" style={{ padding: '10px 0 14px', display: 'grid', gap: 6 }}>
          <span>
            <strong>{settings.globalShortcut}</strong> — {ru ? 'показать / скрыть' : 'show / hide'}
          </span>
          <span>
            <strong>Ctrl+Alt+L</strong> — {ru ? 'сквозные клики' : 'click-through'}
          </span>
          <span>
            <strong>Esc</strong> — {ru ? 'закрыть всплывающие панели' : 'close popovers'}
          </span>
        </div>
      </Card>
    </>
  );
}

function SectionBody({ section }: { section: SectionId }): ReactElement {
  switch (section) {
    case 'general':
      return <GeneralSection />;
    case 'appearance':
      return <AppearanceSection />;
    case 'colors':
      return <ColorsSection />;
    case 'behavior':
      return <BehaviorSection />;
    case 'training':
      return <TrainingSection />;
    case 'privacy':
      return <PrivacySection />;
    default:
      return <AboutSection />;
  }
}

export function SettingsApp(): ReactElement {
  const settings = useSettings();
  const [ready, setReady] = useState(false);
  const [section, setSection] = useState<SectionId>('general');

  useDomKeyCapture(true);

  useEffect(() => {
    document.body.dataset.window = 'settings';
    initRuntime();
    void initSettings().then(() => setReady(true));
  }, []);

  const ru = settings.language === 'ru';
  const sections = useMemo(() => SECTIONS, []);

  if (!ready) {
    return <div className="settings" />;
  }

  return (
    <div className="settings">
      <TitleBar />
      <div className="settings__body">
        <nav className="sidebar" aria-label="Settings sections">
          <div className="sidebar__label">{ru ? 'Настройки' : 'Settings'}</div>
          {sections.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`sidebar__item${section === item.id ? ' is-active' : ''}`}
              onClick={() => setSection(item.id)}
            >
              <Icon name={item.icon} size={15} />
              {ru ? item.ru : item.en}
            </button>
          ))}
          <div className="sidebar__footer">
            {ru
              ? 'Всё работает локально. Введённый текст не сохраняется.'
              : 'Everything runs locally. Typed text is never stored.'}
          </div>
        </nav>
        <main className="content">
          <SectionBody section={section} />
        </main>
      </div>
    </div>
  );
}
