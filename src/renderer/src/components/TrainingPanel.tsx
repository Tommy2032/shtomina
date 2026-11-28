import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { FINGER_BY_ID, CODE_TO_FINGER } from '@shared/fingers';
import type { ExerciseCategory, FingerId } from '@shared/types';
import {
  currentExpectedKey,
  restartSession,
  setTrainingFinger,
  startSession,
  stats,
  stopSession,
  useTraining,
  weakestFinger
} from '../store/training';
import { setSettings, useSettings } from '../store/settings';
import { useNow } from '../hooks/useDesktop';
import { categoryLabel, difficultyLabel } from '../lib/labels';
import { HandDiagram } from './HandDiagram';
import { Icon } from './Icon';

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
const DIFFICULTIES = ['beginner', 'intermediate', 'advanced'] as const;
const FINGER_CYCLE: FingerId[] = ['lp', 'lr', 'lm', 'li', 'ri', 'rm', 'rr', 'rp'];

function displayChar(char: string): string {
  if (char === ' ') return '␣';
  if (char === '\n') return '↵';
  if (char === '\t') return '⇥';
  return char;
}

function nextIn<T>(list: readonly T[], value: T): T {
  const index = list.indexOf(value);
  return list[(index + 1) % list.length];
}

function formatTime(ms: number): string {
  const total = Math.floor(ms / 1000);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }): ReactElement {
  return (
    <div className="stat" data-accent={accent ? '1' : undefined}>
      <span className="stat__value">{value}</span>
      <span className="stat__label">{label}</span>
    </div>
  );
}

function IdlePanel(): ReactElement {
  const settings = useSettings();
  const uiLang = settings.language;
  const trainLang = settings.trainingLanguage;
  const training = useTraining();
  const category = settings.trainingCategory;
  const difficulty = settings.difficulty;
  const finger = training.finger ?? 'li';

  return (
    <section className="training training--idle">
      <div className="training__idle">
        <div className="training__idle-title">
          <span className="training__badge">
            <Icon name="target" size={15} />
          </span>
          <div>
            <strong>{uiLang === 'ru' ? 'Тренажёр слепой печати' : 'Touch typing trainer'}</strong>
            <span>
              {categoryLabel(category, uiLang)} · {difficultyLabel(difficulty, uiLang)}
              {category === 'fingers' ? ` · ${FINGER_BY_ID[finger].short}` : ''}
            </span>
          </div>
        </div>
        <div className="training__cycle">
          <button
            type="button"
            className="pill"
            title={uiLang === 'ru' ? 'Сменить упражнение' : 'Change exercise'}
            onClick={() => setSettings({ trainingCategory: nextIn(CATEGORIES, category) }, true)}
          >
            {categoryLabel(category, uiLang)}
            <Icon name="chevronDown" size={12} />
          </button>
          <button
            type="button"
            className="pill"
            title={uiLang === 'ru' ? 'Сменить сложность' : 'Change difficulty'}
            onClick={() => setSettings({ difficulty: nextIn(DIFFICULTIES, difficulty) }, true)}
          >
            {difficultyLabel(difficulty, uiLang)}
            <Icon name="chevronDown" size={12} />
          </button>
          {category === 'fingers' ? (
            <button
              type="button"
              className="pill"
              title={uiLang === 'ru' ? 'Сменить палец' : 'Change finger'}
              onClick={() => setTrainingFinger(nextIn(FINGER_CYCLE, finger))}
            >
              <span className="pill__dot" style={{ background: `var(--f-${finger})` }} />
              {FINGER_BY_ID[finger].short}
              <Icon name="chevronDown" size={12} />
            </button>
          ) : null}
          <button
            type="button"
            className="pill"
            title={uiLang === 'ru' ? 'Сменить язык упражнения' : 'Change exercise language'}
            onClick={() => setSettings({ trainingLanguage: trainLang === 'en' ? 'ru' : 'en' }, true)}
          >
            {trainLang === 'en' ? 'EN' : 'RU'}
          </button>
        </div>
        <button
          type="button"
          className="btn btn--primary"
          onClick={() =>
            startSession({
              lang: trainLang,
              category,
              difficulty,
              finger: category === 'fingers' ? finger : null
            })
          }
        >
          <Icon name="play" size={13} />
          {uiLang === 'ru' ? 'Начать' : 'Start'}
        </button>
      </div>
    </section>
  );
}

function SummaryPanel(): ReactElement {
  const training = useTraining();
  const settings = useSettings();
  const lang = settings.language;
  const result = stats(training.finishedAt ?? Date.now());
  const weak = weakestFinger();

  return (
    <section className="training training--summary">
      <div className="summary">
        <div className="summary__head">
          <Icon name="sparkles" size={16} />
          <strong>{lang === 'ru' ? 'Сессия завершена' : 'Session complete'}</strong>
          <span>{formatTime(result.elapsedMs)}</span>
        </div>
        <div className="summary__grid">
          <Stat label="WPM" value={String(result.wpm)} accent />
          <Stat label={lang === 'ru' ? 'Точность' : 'Accuracy'} value={`${result.accuracy}%`} />
          <Stat label={lang === 'ru' ? 'Ошибки' : 'Errors'} value={String(result.errors)} />
          <Stat
            label={lang === 'ru' ? 'Слабый палец' : 'Weakest finger'}
            value={weak ? FINGER_BY_ID[weak.finger].short : '—'}
          />
        </div>
        <div className="summary__actions">
          <button type="button" className="btn btn--primary" onClick={() => restartSession()}>
            <Icon name="restart" size={13} />
            {lang === 'ru' ? 'Ещё раз' : 'Practice again'}
          </button>
          <button type="button" className="btn" onClick={() => stopSession()}>
            {lang === 'ru' ? 'Закрыть' : 'Close'}
          </button>
        </div>
      </div>
    </section>
  );
}

export function TrainingPanel(): ReactElement {
  const training = useTraining();
  const settings = useSettings();
  const uiLang = settings.language;
  const trainLang = training.lang;
  const now = useNow(400, training.active);
  const boxRef = useRef<HTMLDivElement>(null);
  const currentRef = useRef<HTMLSpanElement>(null);
  const [offset, setOffset] = useState(0);

  const result = stats(now);
  const target = currentExpectedKey();
  const chars = useMemo(() => Array.from(training.state.text), [training.state.text]);

  useLayoutEffect(() => {
    const box = boxRef.current;
    const element = currentRef.current;
    if (!box || !element) return;
    const lineHeight = Number.parseFloat(getComputedStyle(box).lineHeight) || 22;
    const maxOffset = Math.max(0, box.scrollHeight - box.clientHeight);
    const desired = Math.max(0, element.offsetTop - lineHeight);
    setOffset(Math.min(desired, maxOffset));
  }, [training.state.index, training.state.text]);

  if (!training.active && !training.completed) return <IdlePanel />;
  if (training.completed) return <SummaryPanel />;

  const targetFinger = target ? (CODE_TO_FINGER[target.code] ?? null) : null;
  const hand = targetFinger ? FINGER_BY_ID[targetFinger].hand : 'both';

  return (
    <section className="training" data-result={training.lastResult} data-streak={training.errorStreak > 0 ? '1' : undefined}>
      <div className="training__progress">
        <span style={{ width: `${Math.round(result.progress * 100)}%` }} />
      </div>
      <div className="training__top">
        <div className="training__meta">
          <span className="chip">{categoryLabel(training.category, uiLang)}</span>
          <span className="chip">{difficultyLabel(training.difficulty, uiLang)}</span>
          <span className="chip chip--lang">{trainLang === 'en' ? 'EN' : 'RU'}</span>
          <span className="chip chip--muted">{formatTime(result.elapsedMs)}</span>
        </div>
        <div className="training__stats">
          <Stat label="WPM" value={String(result.wpm)} accent />
          <Stat label={uiLang === 'ru' ? 'Точность' : 'Accuracy'} value={`${result.accuracy}%`} />
          <Stat label={uiLang === 'ru' ? 'Прогресс' : 'Progress'} value={`${Math.round(result.progress * 100)}%`} />
          <Stat label={uiLang === 'ru' ? 'Ошибки' : 'Errors'} value={String(result.errors)} />
        </div>
        <div className="training__actions">
          <button type="button" className="icon-btn" title={uiLang === 'ru' ? 'Заново' : 'Restart'} onClick={() => restartSession()}>
            <Icon name="restart" size={15} />
          </button>
          <button type="button" className="icon-btn" title={uiLang === 'ru' ? 'Остановить' : 'Stop'} onClick={() => stopSession()}>
            <Icon name="close" size={15} />
          </button>
        </div>
      </div>

      <div className="training__main">
        <div className="passage" ref={boxRef}>
          <div className="passage__inner" style={{ transform: `translateY(-${offset}px)` }}>
            {chars.map((char, index) => {
              const isCurrent = index === training.state.index;
              const isDone = index < training.state.index;
              const hasError = Boolean(training.errorMarks[index]);
              const className = [
                'ch',
                isDone ? 'ch--done' : '',
                isCurrent ? 'ch--current' : '',
                char === ' ' ? 'ch--space' : '',
                hasError ? 'ch--error' : ''
              ]
                .filter(Boolean)
                .join(' ');
              return (
                <span key={index} className={className} ref={isCurrent ? currentRef : undefined}>
                  {char === '\n' ? '↵' : char === '\t' ? '⇥' : char}
                </span>
              );
            })}
          </div>
        </div>

        <div className="next">
          <div
            className="next__key"
            key={`${training.resultSeq}-${training.state.index}`}
            data-result={training.lastResult}
            style={{ ['--fc' as string]: `var(--f-${targetFinger ?? 'thumb'})` }}
          >
            <span className="next__char">{target ? displayChar(target.char) : ''}</span>
            {target?.shift ? <span className="next__shift">Shift</span> : null}
          </div>
          <div className="next__info">
            <span className="next__label">{uiLang === 'ru' ? 'Следующая клавиша' : 'Next key'}</span>
            <span className="next__finger">
              {targetFinger ? (uiLang === 'ru' ? FINGER_BY_ID[targetFinger].nameRu : FINGER_BY_ID[targetFinger].nameEn) : '—'}
            </span>
            <div className="next__hands">
              <HandDiagram hand="left" active={targetFinger} size={20} dim={hand === 'right'} />
              <HandDiagram hand="right" active={targetFinger} size={20} dim={hand === 'left'} />
            </div>
          </div>
        </div>
      </div>

      {training.hint ? (
        <div className="training__hint">
          <Icon name="alert" size={13} />
          {training.hint}
        </div>
      ) : null}
    </section>
  );
}
