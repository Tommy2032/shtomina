/** Training session state (exercise generation, input handling, live stats). */

import { useSyncExternalStore } from 'react';
import {
  computeStats,
  createTraining,
  expectedKey as expectedKeyFor,
  fingerScores,
  generateExercise,
  registerChar,
  type FingerScore,
  type TrainingState
} from '@shared/training';
import { charForCode, keyForChar } from '@shared/layouts';
import type { Difficulty, ExerciseCategory, FingerId, Lang, TrainingStats } from '@shared/types';
import { api } from '../bridge';
import { getSettings, setSettings } from './settings';
import { flashKey } from './keys';

export interface TrainingSnapshot {
  active: boolean;
  completed: boolean;
  state: TrainingState;
  lang: Lang;
  category: ExerciseCategory;
  difficulty: Difficulty;
  finger: FingerId | null;
  lastResult: 'correct' | 'incorrect' | 'none';
  resultSeq: number;
  hint: string | null;
  errorStreak: number;
  /** How many wrong presses happened at each character index (for marking). */
  errorMarks: Record<number, number>;
  startedAt: number | null;
  finishedAt: number | null;
}

const EMPTY_STATE = createTraining('');

let snapshot: TrainingSnapshot = {
  active: false,
  completed: false,
  state: EMPTY_STATE,
  lang: 'en',
  category: 'home',
  difficulty: 'beginner',
  finger: null,
  lastResult: 'none',
  resultSeq: 0,
  hint: null,
  errorStreak: 0,
  errorMarks: {},
  startedAt: null,
  finishedAt: null
};

const listeners = new Set<() => void>();

function commit(patch: Partial<TrainingSnapshot>): void {
  const wasActive = snapshot.active;
  snapshot = { ...snapshot, ...patch };
  if (snapshot.active !== wasActive) {
    api.reportTrainingState(snapshot.active);
  }
  for (const listener of listeners) listener();
}

export function subscribeTraining(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getTraining(): TrainingSnapshot {
  return snapshot;
}

export function useTraining(): TrainingSnapshot {
  return useSyncExternalStore(subscribeTraining, getTraining, getTraining);
}

export interface StartOptions {
  lang?: Lang;
  category?: ExerciseCategory;
  difficulty?: Difficulty;
  finger?: FingerId | null;
}

export function startSession(options: StartOptions = {}): void {
  const settings = getSettings();
  const lang = options.lang ?? settings.language;
  const category = options.category ?? settings.trainingCategory;
  const difficulty = options.difficulty ?? settings.difficulty;
  const finger = options.finger ?? null;

  const text = generateExercise({
    lang,
    category,
    difficulty,
    finger: finger ?? 'li',
    customText: lang === 'ru' ? settings.customTextRu : settings.customTextEn,
    seed: Date.now() & 0x7fffffff
  });

  commit({
    active: true,
    completed: false,
    state: createTraining(text),
    lang,
    category,
    difficulty,
    finger,
    lastResult: 'none',
    resultSeq: snapshot.resultSeq,
    hint: null,
    errorStreak: 0,
    errorMarks: {},
    startedAt: null,
    finishedAt: null
  });

  setSettings({ trainingLanguage: lang, trainingCategory: category, difficulty });
}

export function stopSession(): void {
  commit({ active: false, completed: false, hint: null });
}

export function restartSession(): void {
  const { lang, category, difficulty, finger } = snapshot;
  startSession({ lang, category, difficulty, finger });
}

export function setSessionLanguage(lang: Lang): void {
  startSession({ lang });
}

export function setSessionCategory(category: ExerciseCategory, finger?: FingerId | null): void {
  startSession({ category, finger });
}

export function setSessionDifficulty(difficulty: Difficulty): void {
  startSession({ difficulty });
}

export function setTrainingFinger(finger: FingerId): void {
  commit({ finger });
}

function buildHint(
  expected: string,
  pressed: string,
  code: string,
  trainLang: Lang,
  uiLang: Lang,
  mods: { shift: boolean; caps: boolean }
): string | null {
  const ru = uiLang === 'ru';
  if (expected === ' ' || expected === '\n' || expected === '\t') {
    if (expected === ' ') return ru ? 'Нажмите пробел большим пальцем.' : 'Press the space bar with a thumb.';
    if (expected === '\n') return ru ? 'Нажмите Enter.' : 'Press Enter.';
    return null;
  }
  if (!keyForChar(expected, trainLang)) {
    return ru
      ? 'Этот символ недоступен в выбранной раскладке.'
      : 'This character is not available in the current keyboard layout.';
  }
  const other: Lang = trainLang === 'en' ? 'ru' : 'en';
  const otherChar = charForCode(code, other, mods);
  const currentChar = charForCode(code, trainLang, mods);
  // Only a real layout mismatch: the key produces a different character in the
  // other layout and that character is what the user actually typed.
  if (otherChar && otherChar !== currentChar && otherChar === pressed && pressed !== expected) {
    if (ru) {
      return trainLang === 'ru'
        ? 'Не та раскладка — переключитесь на Русский (RU).'
        : 'Не та раскладка — переключитесь на English (EN).';
    }
    return trainLang === 'ru'
      ? 'Layout mismatch — switch to Русский (RU).'
      : 'Layout mismatch — switch to English (EN).';
  }
  const target = keyForChar(expected, trainLang);
  if (target?.shift) return ru ? 'Удерживайте Shift для этого символа.' : 'Hold Shift for this character.';
  return null;
}

/** Called for every printable physical key press while a session is active. */
export function handleChar(
  char: string,
  code: string,
  mods: { shift: boolean; caps: boolean }
): void {
  if (!snapshot.active || snapshot.completed) return;
  const expected = snapshot.state.text[snapshot.state.index] ?? null;
  if (expected === null) return;

  const now = Date.now();
  const { state, result } = registerChar(snapshot.state, char, now, code);

  if (result === 'ignored') return;

  if (result === 'incorrect') {
    flashKey(code, 'wrong');
    commit({
      state,
      lastResult: 'incorrect',
      resultSeq: snapshot.resultSeq + 1,
      hint: buildHint(expected, char, code, snapshot.lang, getSettings().language, mods),
      errorStreak: snapshot.errorStreak + 1,
      errorMarks: {
        ...snapshot.errorMarks,
        [snapshot.state.index]: (snapshot.errorMarks[snapshot.state.index] ?? 0) + 1
      },
      startedAt: snapshot.startedAt ?? now
    });
    return;
  }

  flashKey(code, 'correct');
  const finished = result === 'finished';
  commit({
    state,
    lastResult: 'correct',
    resultSeq: snapshot.resultSeq + 1,
    hint: null,
    errorStreak: 0,
    startedAt: snapshot.startedAt ?? now,
    completed: finished,
    finishedAt: finished ? now : null,
    active: finished ? false : true
  });
}

export function stats(now = Date.now()): TrainingStats {
  return computeStats(snapshot.state, now);
}

export function currentExpectedKey(): { code: string; shift: boolean; char: string } | null {
  if (!snapshot.active || snapshot.completed) return null;
  return expectedKeyFor(snapshot.state, snapshot.lang);
}

export function currentFingerScores(): Partial<Record<FingerId, FingerScore>> {
  return fingerScores(snapshot.state);
}

export function weakestFinger(): { finger: FingerId; score: FingerScore } | null {
  const scores = fingerScores(snapshot.state);
  let worst: { finger: FingerId; score: FingerScore } | null = null;
  for (const [finger, score] of Object.entries(scores) as Array<[FingerId, FingerScore]>) {
    if (score.errors === 0) continue;
    if (!worst || score.accuracy < worst.score.accuracy) worst = { finger, score };
  }
  return worst;
}
