import { describe, expect, it } from 'vitest';
import {
  computeStats,
  createTraining,
  expectedChar,
  expectedKey,
  fingerScores,
  generateExercise,
  mulberry32,
  normalizeText,
  registerChar,
  untypeableChars
} from '../src/shared/training';
import type { Difficulty, ExerciseCategory, Lang } from '../src/shared/types';
import { HOME_ROW_CODES, charForCode } from '../src/shared/layouts';

const LANGS: Lang[] = ['en', 'ru'];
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
const DIFFICULTIES: Difficulty[] = ['beginner', 'intermediate', 'advanced'];

describe('training state', () => {
  it('normalises whitespace and tabs', () => {
    expect(normalizeText('  a\t\tb\r\nc  ')).toBe('a b\nc');
    expect(normalizeText('one   two')).toBe('one two');
  });

  it('starts at the first character with zero counters', () => {
    const state = createTraining('abc');
    expect(state).toMatchObject({ text: 'abc', index: 0, correct: 0, errors: 0, typed: 0 });
    expect(expectedChar(state)).toBe('a');
    expect(expectedChar({ ...state, index: 3 })).toBeNull();
  });

  it('advances only on a correct character', () => {
    let state = createTraining('ab');
    let result = registerChar(state, 'x', 1000, 'KeyX');
    expect(result.result).toBe('incorrect');
    state = result.state;
    expect(state.index).toBe(0);
    expect(state.errors).toBe(1);
    expect(state.startedAt).toBe(1000);

    result = registerChar(state, 'a', 2000, 'KeyA');
    expect(result.result).toBe('correct');
    state = result.state;
    expect(state.index).toBe(1);
    expect(state.correct).toBe(1);
    expect(state.byCode.KeyA).toEqual({ correct: 1, errors: 0 });
    expect(state.byCode.KeyX).toEqual({ correct: 0, errors: 1 });
  });

  it('finishes exactly on the last character and then ignores input', () => {
    let state = createTraining('ab');
    state = registerChar(state, 'a', 1000).state;
    const final = registerChar(state, 'b', 2000, 'KeyB');
    expect(final.result).toBe('finished');
    expect(final.state.index).toBe(2);
    expect(final.state.finishedAt).toBe(2000);
    const after = registerChar(final.state, 'c', 3000);
    expect(after.result).toBe('finished');
    expect(after.state.index).toBe(2);
  });

  it('treats CR as Enter', () => {
    const state = createTraining('a\nb');
    const next = registerChar(registerChar(state, 'a', 1).state, '\r', 2);
    expect(next.result).toBe('correct');
    expect(next.state.index).toBe(2);
  });

  it('computes accuracy and progress', () => {
    let state = createTraining('abcdefghij');
    state = registerChar(state, 'a', 0).state;
    state = registerChar(state, 'b', 0).state;
    state = registerChar(state, 'x', 0).state;
    const stats = computeStats(state, 60000);
    expect(stats.correct).toBe(2);
    expect(stats.errors).toBe(1);
    expect(stats.typed).toBe(3);
    expect(stats.accuracy).toBeCloseTo(66.7, 1);
    expect(stats.progress).toBeCloseTo(0.2, 6);
    expect(stats.elapsedMs).toBe(60000);
  });

  it('computes WPM from correct characters per five per minute', () => {
    let state = createTraining('abcdefghijklmno');
    const chars = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'];
    for (const char of chars) state = registerChar(state, char, 0).state;
    const stats = computeStats(state, 60000);
    expect(stats.correct).toBe(10);
    expect(stats.wpm).toBe(2);
  });

  it('reports 100% accuracy before typing and 0 WPM', () => {
    const stats = computeStats(createTraining('abc'), 5000);
    expect(stats.accuracy).toBe(100);
    expect(stats.wpm).toBe(0);
    expect(stats.elapsedMs).toBe(0);
  });

  it('aggregates accuracy per finger', () => {
    let state = createTraining('asdfjkl;');
    const inputs: Array<[string, string]> = [
      ['a', 'KeyA'],
      ['s', 'KeyS'],
      ['x', 'KeyX'],
      ['d', 'KeyD'],
      ['f', 'KeyF'],
      ['j', 'KeyJ'],
      ['k', 'KeyK'],
      ['l', 'KeyL'],
      [';', 'Semicolon']
    ];
    for (const [char, code] of inputs) state = registerChar(state, char, 0, code).state;
    const scores = fingerScores(state);
    expect(scores.lp).toMatchObject({ correct: 1, errors: 0 });
    expect(scores.lr).toMatchObject({ correct: 1, errors: 1 });
    expect(scores.lr?.accuracy).toBe(50);
    expect(scores.li).toMatchObject({ correct: 1 });
    expect(scores.rp).toMatchObject({ correct: 1 });
  });

  it('resolves the expected physical key including Shift', () => {
    const state = createTraining('A');
    expect(expectedKey(state, 'en')).toEqual({ code: 'KeyA', shift: true, char: 'A' });
    const ru = createTraining('Ж');
    expect(expectedKey(ru, 'ru')).toEqual({ code: 'Semicolon', shift: true, char: 'Ж' });
    const space = registerChar(createTraining('a b'), 'a', 0).state;
    expect(expectedKey(space, 'en')).toEqual({ code: 'Space', shift: false, char: ' ' });
  });
});

describe('exercise generation', () => {
  it('has a deterministic PRNG', () => {
    const a = mulberry32(123);
    const b = mulberry32(123);
    const seqA = Array.from({ length: 8 }, () => a());
    const seqB = Array.from({ length: 8 }, () => b());
    expect(seqA).toEqual(seqB);
    expect(new Set(seqA).size).toBeGreaterThan(1);
  });

  it('produces only typeable characters for every language/category/difficulty', () => {
    for (const lang of LANGS) {
      for (const category of CATEGORIES) {
        for (const difficulty of DIFFICULTIES) {
          for (let seed = 1; seed <= 8; seed++) {
            const text = generateExercise({ lang, category, difficulty, seed, finger: 'li' });
            expect(text.length, `${lang}/${category}/${difficulty}`).toBeGreaterThan(0);
            expect(untypeableChars(text, lang), `${lang}/${category}/${difficulty}/${seed}: ${text}`).toEqual([]);
          }
        }
      }
    }
  });

  it('respects the requested difficulty length', () => {
    const short = generateExercise({ lang: 'en', category: 'full', difficulty: 'beginner', seed: 4 });
    const long = generateExercise({ lang: 'en', category: 'full', difficulty: 'advanced', seed: 4 });
    expect(long.length).toBeGreaterThan(short.length);
  });

  it('uses custom text verbatim when provided', () => {
    const text = generateExercise({
      lang: 'en',
      category: 'custom',
      difficulty: 'beginner',
      customText: 'hello  world\nagain',
      seed: 1
    });
    expect(text).toBe('hello world\nagain');
  });

  it('skips custom characters that cannot be typed on the layout', () => {
    const text = generateExercise({
      lang: 'en',
      category: 'custom',
      difficulty: 'beginner',
      customText: 'a€b😀 c',
      seed: 1
    });
    expect(text).toBe('ab c');
    expect(untypeableChars(text, 'en')).toEqual([]);
  });

  it('falls back to a normal exercise when custom text is empty', () => {
    const text = generateExercise({ lang: 'ru', category: 'custom', difficulty: 'beginner', customText: '   ' });
    expect(text.length).toBeGreaterThan(0);
    expect(untypeableChars(text, 'ru')).toEqual([]);
  });

  it('generates finger drills from the requested finger', () => {
    const text = generateExercise({ lang: 'en', category: 'fingers', difficulty: 'beginner', finger: 'lp', seed: 2 });
    expect(untypeableChars(text, 'en')).toEqual([]);
    const allowed = new Set(
      ['Escape', 'Backquote', 'Digit1', 'KeyQ', 'KeyA', 'KeyZ', 'Tab', 'CapsLock', 'ShiftLeft', 'ControlLeft', 'MetaLeft', 'F1']
        .map((code) => charForCode(code, 'en'))
        .filter((char): char is string => Boolean(char && char !== ' '))
    );
    for (const char of text) {
      if (char === ' ') continue;
      expect(allowed.has(char), `unexpected ${char}`).toBe(true);
    }
  });

  it('generates Russian home row drills from ФЫВА ОЛДЖ', () => {
    const text = generateExercise({ lang: 'ru', category: 'home', difficulty: 'beginner', seed: 9 });
    expect(untypeableChars(text, 'ru')).toEqual([]);
    expect(text).toMatch(/[а-яё]/i);
  });

  it('keeps home-row drills inside the home-row alphabet', () => {
    const text = generateExercise({ lang: 'en', category: 'home', difficulty: 'beginner', seed: 3, targetLength: 20 });
    // ASDFGHJKL; — G and H are index-finger reaches but still part of the row.
    for (const char of text) {
      if (char === ' ') continue;
      expect('asdfghjkl;'.includes(char), `unexpected ${char} in ${text}`).toBe(true);
    }
  });

  it('reports characters that are not on the layout', () => {
    expect(untypeableChars('abc€', 'en')).toEqual(['€']);
    expect(untypeableChars('привет', 'ru')).toEqual([]);
    expect(untypeableChars('привет', 'en')).toEqual(expect.arrayContaining(['п', 'р', 'и', 'в', 'е', 'т']));
  });
});
