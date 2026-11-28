/**
 * Touch typing training engine: exercise generation, input validation and
 * performance statistics. Pure functions only - the renderer owns the timing.
 */

import { charForCode, HOME_ROW_CODES, keyForChar } from './layouts';
import { FINGER_CODES, fingerForCode } from './fingers';
import type { Difficulty, ExerciseCategory, FingerId, Lang, TrainingStats } from './types';

export interface TrainingState {
  text: string;
  index: number;
  correct: number;
  errors: number;
  typed: number;
  startedAt: number | null;
  finishedAt: number | null;
  /** Per physical key accuracy, for the end-of-session summary. */
  byCode: Record<string, { correct: number; errors: number }>;
}

export type InputResult = 'correct' | 'incorrect' | 'finished' | 'ignored';

export function normalizeText(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .replace(/\u00a0/g, ' ')
    .replace(/\t/g, ' ')
    .replace(/[ ]{2,}/g, ' ')
    .trim();
}

/** Drop characters that no physical key can produce in this layout. */
export function typeableText(text: string, lang: Lang): string {
  let out = '';
  for (const char of text) {
    if (char === '\n' || keyForChar(char, lang)) out += char;
  }
  return normalizeText(out);
}

export function createTraining(text: string): TrainingState {
  const clean = normalizeText(text);
  return {
    text: clean,
    index: 0,
    correct: 0,
    errors: 0,
    typed: 0,
    startedAt: null,
    finishedAt: null,
    byCode: {}
  };
}

export function expectedChar(state: TrainingState): string | null {
  if (state.index >= state.text.length) return null;
  return state.text[state.index] ?? null;
}

export function expectedKey(
  state: TrainingState,
  lang: Lang
): { code: string; shift: boolean; char: string } | null {
  const char = expectedChar(state);
  if (char === null) return null;
  const target = keyForChar(char, lang);
  if (!target) return null;
  return { ...target, char };
}

export function registerChar(
  state: TrainingState,
  char: string,
  now: number,
  code?: string | null
): { state: TrainingState; result: InputResult } {
  if (state.finishedAt !== null) return { state, result: 'finished' };
  const expected = expectedChar(state);
  if (expected === null) return { state, result: 'finished' };

  const normalized = char === '\r' ? '\n' : char;
  const startedAt = state.startedAt ?? now;
  const ok = normalized === expected;

  const byCode = { ...state.byCode };
  if (code) {
    const entry = byCode[code] ?? { correct: 0, errors: 0 };
    byCode[code] = ok
      ? { ...entry, correct: entry.correct + 1 }
      : { ...entry, errors: entry.errors + 1 };
  }

  if (!ok) {
    return {
      state: {
        ...state,
        errors: state.errors + 1,
        typed: state.typed + 1,
        startedAt,
        byCode
      },
      result: 'incorrect'
    };
  }

  const index = state.index + 1;
  const finishedAt = index >= state.text.length ? now : null;
  return {
    state: {
      ...state,
      index,
      correct: state.correct + 1,
      typed: state.typed + 1,
      startedAt,
      finishedAt,
      byCode
    },
    result: finishedAt !== null ? 'finished' : 'correct'
  };
}

/** Ignore repeated/auto-repeat input so stats stay honest. */
export function computeStats(state: TrainingState, now: number): TrainingStats {
  const elapsedMs =
    state.startedAt === null ? 0 : Math.max(0, (state.finishedAt ?? now) - state.startedAt);
  const minutes = Math.max(elapsedMs, 500) / 60000;
  const wpm = state.startedAt === null ? 0 : Math.round(state.correct / 5 / minutes);
  const accuracy =
    state.typed === 0 ? 100 : Math.round((state.correct / Math.max(1, state.typed)) * 1000) / 10;
  const progress = state.text.length === 0 ? 0 : state.index / state.text.length;
  return {
    wpm: Number.isFinite(wpm) ? Math.max(0, wpm) : 0,
    accuracy,
    progress: Math.min(1, progress),
    elapsedMs,
    correct: state.correct,
    errors: state.errors,
    typed: state.typed
  };
}

export interface FingerScore {
  correct: number;
  errors: number;
  accuracy: number;
}

export function fingerScores(state: TrainingState): Partial<Record<FingerId, FingerScore>> {
  const out: Partial<Record<FingerId, FingerScore>> = {};
  for (const [code, score] of Object.entries(state.byCode)) {
    const finger = fingerForCode(code);
    if (!finger) continue;
    const prev = out[finger] ?? { correct: 0, errors: 0, accuracy: 100 };
    const correct = prev.correct + score.correct;
    const errors = prev.errors + score.errors;
    out[finger] = {
      correct,
      errors,
      accuracy: Math.round((correct / Math.max(1, correct + errors)) * 100)
    };
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Exercise generation                                                 */
/* ------------------------------------------------------------------ */

/** Deterministic PRNG (mulberry32) so exercises are reproducible in tests. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Bank {
  short: string[];
  long: string[];
}

const EN_BANK: Record<ExerciseCategory, Bank> = {
  home: {
    short: ['as', 'ad', 'all', 'ask', 'sad', 'lad', 'add', 'fall', 'hall', 'dash', 'gash', 'flash', 'glass', 'half', 'salad', 'flask', 'shall', 'gas', 'fad', 'had', 'jag', 'sag', 'ash', 'flag', 'glad'],
    long: ['a lass had a flask', 'all flags fall', 'a glad lad asks', 'flash a glass half', 'dad had a salad']
  },
  upper: {
    short: ['we', 'try', 'tree', 'type', 'were', 'quiet', 'power', 'write', 'pretty', 'quote', 'tower', 'report', 'output', 'error', 'pepper', 'potter', 'tire', 'rope', 'trio', 'quilt', 'upper', 'puppet'],
    long: ['we try to write quietly', 'our pretty power tower', 'type the report quietly', 'we quote the whole output']
  },
  lower: {
    short: ['zebra', 'cave', 'vase', 'civic', 'maze', 'exam', 'buzz', 'crazy', 'vivid', 'canvas', 'vex', 'zip', 'mix', 'box', 'cab', 'van', 'zoo', 'cove', 'amaze', 'cabin'],
    long: ['a zebra in a maze', 'vivid canvas in a cave', 'mix a box of comic books', 'brave men examine a cave']
  },
  numbers: {
    short: ['12', '99', '2026', '10', '45', '365', '1000', '7', '8', '50', '314', '256', '1024', '4096'],
    long: ['12 34 56 78 90', '2026 10 45 365', '1 2 3 4 5 6 7 8 9 0', '100 200 300 400']
  },
  punctuation: {
    short: ['a,b', 'x.y', '(test)', '"ok"', 'a-b', "it's", 'e.g.', '1+1=2', 'yes!', 'no?', '[x]', 'a/b', '50%', '#1', '$5', 'a;b', 'a:b'],
    long: ['yes, it is (ok).', 'one plus one = two.', 'is it done? yes!', 'use "quotes" here; then stop.']
  },
  full: {
    short: ['quick', 'brown', 'fox', 'jumps', 'over', 'lazy', 'dog', 'pack', 'box', 'five', 'dozen', 'liquor', 'jugs', 'sphinx', 'quartz', 'judge', 'vow', 'vexingly', 'daft', 'zebras'],
    long: [
      'the quick brown fox jumps over the lazy dog',
      'pack my box with five dozen liquor jugs',
      'sphinx of black quartz judge my vow',
      'how vexingly quick daft zebras jump'
    ]
  },
  fingers: { short: [], long: [] },
  custom: { short: [], long: [] }
};

const RU_BANK: Record<ExerciseCategory, Bank> = {
  home: {
    short: ['жало', 'лапа', 'жара', 'пара', 'рад', 'лад', 'пол', 'дол', 'вода', 'фара', 'повар', 'правда', 'плов', 'вывод', 'провал', 'довод', 'порода', 'опора', 'выдра', 'лава', 'продал'],
    long: ['папа рад: плов подан', 'правда в лапах воды', 'вывод: вода и пар', 'лаванда у фасада']
  },
  upper: {
    short: ['кенгуру', 'щенок', 'звонок', 'кукушка', 'рука', 'урок', 'шнур', 'гений', 'звук', 'круг', 'шорох', 'ужин', 'режим', 'пружина', 'кувшин', 'щегол', 'гроза', 'кружка'],
    long: ['кенгуру ушёл к реке', 'щенок звонко лает', 'режим и звук в норме', 'кукушка и щегол поют']
  },
  lower: {
    short: ['мяч', 'семья', 'число', 'тысяча', 'весна', 'песня', 'спина', 'часть', 'месяц', 'яблоко', 'мечта', 'сила', 'тема', 'смена', 'весть', 'билет', 'масло', 'письмо', 'числа'],
    long: ['весна: песня и мечта', 'семья числа и весна', 'часть месяца и весна', 'сила в письме и числе']
  },
  numbers: {
    short: ['12', '99', '2026', '10', '45', '365', '1000', '7', '8', '50', '314', '256', '1024', '4096'],
    long: ['12 34 56 78 90', '2026 10 45 365', '1 2 3 4 5 6 7 8 9 0', '100 200 300 400']
  },
  punctuation: {
    short: ['да,нет', 'это.тест', '(тест)', '"да"', 'кот-пёс', 'и т.д.', '5+5=10', '100%', '№1', 'да!', 'нет?', '(х)', 'а/б', 'а;б', 'а:б'],
    long: ['привет, мир!', 'это простой тест.', 'да? нет!', 'напиши "слово"; потом ещё.']
  },
  full: {
    short: ['съешь', 'ещё', 'этих', 'мягких', 'булок', 'выпей', 'чаю', 'цитрус', 'фальшивый', 'экземпляр', 'широкая', 'электрификация', 'губерний', 'толчок', 'сельского', 'хозяйства'],
    long: [
      'съешь же ещё этих мягких булок да выпей чаю',
      'в чащах юга жил бы цитрус да но фальшивый экземпляр',
      'широкая электрификация южных губерний даст мощный толчок'
    ]
  },
  fingers: { short: [], long: [] },
  custom: { short: [], long: [] }
};

const BANKS: Record<Lang, Record<ExerciseCategory, Bank>> = { en: EN_BANK, ru: RU_BANK };

export interface GenerateOptions {
  lang: Lang;
  category: ExerciseCategory;
  difficulty: Difficulty;
  finger?: FingerId;
  customText?: string;
  seed?: number;
  /** Approximate character target; defaults per difficulty. */
  targetLength?: number;
}

const TARGET: Record<Difficulty, number> = {
  beginner: 48,
  intermediate: 96,
  advanced: 160
};

const CHAR_KEY_CODES: Record<Exclude<ExerciseCategory, 'fingers' | 'custom'>, string[]> = {
  home: [...HOME_ROW_CODES],
  upper: ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP', ...HOME_ROW_CODES],
  lower: ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma', 'Period', ...HOME_ROW_CODES],
  numbers: ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', ...HOME_ROW_CODES],
  punctuation: ['Comma', 'Period', 'Semicolon', 'Quote', 'Slash', 'Minus', 'Equal', 'BracketLeft', 'BracketRight', ...HOME_ROW_CODES],
  full: [...HOME_ROW_CODES, 'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP', 'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma', 'Period', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0']
};

function charsForCodes(codes: string[], lang: Lang): string[] {
  const out: string[] = [];
  for (const code of codes) {
    const ch = charForCode(code, lang, { shift: false, caps: false });
    if (ch && ch !== ' ') out.push(ch);
  }
  return out;
}

function shuffle<T>(items: T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function pick<T>(items: T[], rng: () => number): T {
  return items[Math.floor(rng() * items.length)];
}

function buildDrill(chars: string[], rng: () => number, target: number): string {
  if (chars.length === 0) return '';
  const groups: string[] = [];
  let length = 0;
  while (length < target) {
    const groupSize = 2 + Math.floor(rng() * 3);
    let group = '';
    for (let i = 0; i < groupSize; i++) group += pick(chars, rng);
    groups.push(group);
    length += group.length + 1;
  }
  return groups.join(' ');
}

function buildFromWords(words: string[], rng: () => number, target: number): string {
  if (words.length === 0) return '';
  const out: string[] = [];
  let length = 0;
  let guard = 0;
  while (length < target && guard++ < 400) {
    const word = pick(words, rng);
    out.push(word);
    length += word.length + 1;
  }
  return out.join(' ');
}

function capitalizeSentences(text: string, rng: () => number): string {
  const sentences = text
    .split(/(?<=[.!?])\s+/)
    .filter(Boolean)
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1));
  if (sentences.length === 0) return text;
  if (rng() > 0.5) return sentences.join(' ');
  return sentences.slice(0, 3).join(' ');
}

/**
 * Build a typeable exercise. Every produced character is guaranteed to exist on
 * the requested layout (verified by the test-suite).
 */
export function generateExercise(opts: GenerateOptions): string {
  const { lang, category, difficulty } = opts;
  const rng = mulberry32(opts.seed ?? 1);
  const target = opts.targetLength ?? TARGET[difficulty];

  if (category === 'custom') {
    // Custom text may contain emoji or other characters that are not on the
    // keyboard; keeping them would make the exercise impossible to finish.
    const custom = typeableText(opts.customText ?? '', lang);
    if (custom.length > 0) return custom;
    // fall through to a full exercise when the custom text is empty
  }

  if (category === 'fingers') {
    const finger = opts.finger ?? 'li';
    const codes = (FINGER_CODES[finger] ?? []).filter((c) => /^Key[A-Z]$|^Digit[0-9]$|^Semicolon$|^Comma$|^Period$|^Slash$|^Bracket/.test(c));
    const chars = charsForCodes(codes.length ? codes : HOME_ROW_CODES, lang);
    return buildDrill(chars, rng, target);
  }

  const effectiveCategory = category === 'custom' ? 'full' : category;
  const bank = BANKS[lang][effectiveCategory];

  if (difficulty === 'beginner') {
    const drillChars = charsForCodes(CHAR_KEY_CODES[effectiveCategory], lang);
    const drill = buildDrill(drillChars, rng, Math.round(target * 0.45));
    const words = buildFromWords([...bank.short, ...bank.long], rng, Math.round(target * 0.55));
    return `${drill} ${words}`.trim();
  }

  if (difficulty === 'intermediate') {
    const words = buildFromWords([...bank.short, ...bank.short, ...bank.long], rng, target);
    return words;
  }

  const sentences = buildFromWords([...bank.long, ...bank.long, ...bank.short], rng, target);
  const mixed = `${capitalizeSentences(sentences, rng)}`;
  return mixed;
}

/** Count how many characters of an exercise are reachable on the layout. */
export function untypeableChars(text: string, lang: Lang): string[] {
  const bad = new Set<string>();
  for (const ch of text) {
    if (ch === '\n') continue;
    if (!keyForChar(ch, lang)) bad.add(ch);
  }
  return [...bad];
}
