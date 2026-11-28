// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { setSettings } from '../src/renderer/src/store/settings';
import {
  currentExpectedKey,
  currentFingerScores,
  getTraining,
  handleChar,
  restartSession,
  setTrainingFinger,
  startSession,
  stats,
  stopSession,
  weakestFinger
} from '../src/renderer/src/store/training';
import { api } from '../src/renderer/src/bridge';
import { getKeyVisual } from '../src/renderer/src/store/keys';
import { CODE_TO_FINGER } from '../src/shared/fingers';

function type(char: string, code: string, mods: { shift?: boolean; caps?: boolean } = {}): void {
  handleChar(char, code, { shift: false, caps: false, ...mods });
}

beforeEach(() => {
  stopSession();
  setSettings(
    {
      language: 'en',
      trainingLanguage: 'en',
      trainingCategory: 'custom',
      difficulty: 'beginner',
      customTextEn: 'ab',
      customTextRu: 'аб'
    },
    true
  );
});

describe('training session', () => {
  it('starts a session from the current settings', () => {
    startSession();
    const training = getTraining();
    expect(training.active).toBe(true);
    expect(training.completed).toBe(false);
    expect(training.lang).toBe('en');
    expect(training.category).toBe('custom');
    expect(training.state.text).toBe('ab');
    expect(training.state.index).toBe(0);
  });

  it('highlights the next key and finger', () => {
    startSession({ lang: 'en', category: 'custom' });
    const target = currentExpectedKey();
    expect(target).toEqual({ code: 'KeyA', shift: false, char: 'a' });
    expect(CODE_TO_FINGER[target!.code]).toBe('lp');
  });

  it('accepts a correct character and advances', () => {
    startSession({ lang: 'en', category: 'custom' });
    type('a', 'KeyA');
    const training = getTraining();
    expect(training.state.index).toBe(1);
    expect(training.lastResult).toBe('correct');
    expect(training.errorStreak).toBe(0);
    expect(currentExpectedKey()).toEqual({ code: 'KeyB', shift: false, char: 'b' });
    expect(getKeyVisual('KeyA').feedback).toBe('correct');
  });

  it('rejects a wrong character without advancing and shows a hint', () => {
    startSession({ lang: 'en', category: 'custom' });
    type('x', 'KeyX');
    const training = getTraining();
    expect(training.state.index).toBe(0);
    expect(training.state.errors).toBe(1);
    expect(training.lastResult).toBe('incorrect');
    expect(training.errorStreak).toBe(1);
    expect(training.errorMarks[0]).toBe(1);
    expect(getKeyVisual('KeyX').feedback).toBe('wrong');
    expect(training.hint).toBeNull();
  });

  it('explains a layout mismatch when the other layout produced the key', () => {
    setSettings({ customTextRu: 'ф' }, true);
    startSession({ lang: 'ru', category: 'custom' });
    // The user is typing with the English layout: KeyA produces "a", not "ф".
    type('a', 'KeyA');
    const training = getTraining();
    expect(training.lastResult).toBe('incorrect');
    expect(training.hint).toContain('Русский');
  });

  it('finishes the exercise and reports final statistics', () => {
    startSession({ lang: 'en', category: 'custom' });
    type('a', 'KeyA');
    type('b', 'KeyB');
    const training = getTraining();
    expect(training.active).toBe(false);
    expect(training.completed).toBe(true);
    expect(training.finishedAt).not.toBeNull();
    const result = stats(training.finishedAt ?? Date.now());
    expect(result.correct).toBe(2);
    expect(result.errors).toBe(0);
    expect(result.progress).toBe(1);
    expect(result.accuracy).toBe(100);
  });

  it('counts accuracy across correct and incorrect input', () => {
    startSession({ lang: 'en', category: 'custom' });
    type('a', 'KeyA');
    type('x', 'KeyX');
    type('b', 'KeyB');
    const result = stats(Date.now());
    expect(result.correct).toBe(2);
    expect(result.errors).toBe(1);
    expect(result.accuracy).toBeCloseTo(66.7, 1);
  });

  it('ignores input when no session is active', () => {
    stopSession();
    const before = getTraining().state.index;
    type('a', 'KeyA');
    expect(getTraining().state.index).toBe(before);
    expect(getTraining().active).toBe(false);
  });

  it('restarts with the same exercise options', () => {
    startSession({ lang: 'ru', category: 'custom', difficulty: 'advanced' });
    type('а', 'KeyA');
    expect(getTraining().state.index).toBe(1);
    restartSession();
    const training = getTraining();
    expect(training.state.index).toBe(0);
    expect(training.lang).toBe('ru');
    expect(training.difficulty).toBe('advanced');
    expect(training.active).toBe(true);
  });

  it('reports per-finger accuracy', () => {
    setSettings({ customTextEn: 'asdf' }, true);
    startSession({ lang: 'en', category: 'custom' });
    type('a', 'KeyA');
    type('s', 'KeyS');
    type('x', 'KeyX');
    const scores = currentFingerScores();
    expect(scores.lp).toMatchObject({ correct: 1, errors: 0, accuracy: 100 });
    expect(scores.lr).toMatchObject({ correct: 1, errors: 1, accuracy: 50 });
    expect(weakestFinger()?.finger).toBe('lr');
  });

  it('ignores further input after the exercise is finished', () => {
    startSession({ lang: 'en', category: 'custom' });
    type('a', 'KeyA');
    type('b', 'KeyB');
    type('c', 'KeyC');
    expect(getTraining().state.typed).toBe(2);
    expect(getTraining().state.errors).toBe(0);
  });

  it('localizes hints in Russian when UI language is ru', () => {
    setSettings({ language: 'ru', customTextEn: 'A b' }, true);
    startSession({ lang: 'en', category: 'custom' });
    type('a', 'KeyA');
    expect(getTraining().hint).toContain('Shift');
    type('A', 'KeyA', { shift: true });
    type('x', 'KeyX');
    expect(getTraining().hint).toContain('пробел');
  });

  it('updates selected finger without starting a training session', () => {
    stopSession();
    setTrainingFinger('rm');
    const training = getTraining();
    expect(training.active).toBe(false);
    expect(training.finger).toBe('rm');
  });

  it('reports active training state changes through the desktop bridge', async () => {
    expect(await api.getTrainingState()).toBe(false);
    startSession({ lang: 'en', category: 'custom' });
    expect(await api.getTrainingState()).toBe(true);
    type('a', 'KeyA');
    type('b', 'KeyB');
    expect(await api.getTrainingState()).toBe(false);
  });
});
