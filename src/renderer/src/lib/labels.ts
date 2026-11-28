import type { Difficulty, ExerciseCategory, Lang, ThemeMode, VizMode } from '@shared/types';

export const CATEGORY_LABELS: Record<ExerciseCategory, { en: string; ru: string }> = {
  home: { en: 'Home row', ru: 'Основной ряд' },
  upper: { en: 'Upper row', ru: 'Верхний ряд' },
  lower: { en: 'Lower row', ru: 'Нижний ряд' },
  numbers: { en: 'Numbers', ru: 'Цифры' },
  punctuation: { en: 'Punctuation', ru: 'Пунктуация' },
  full: { en: 'Full keyboard', ru: 'Вся клавиатура' },
  fingers: { en: 'Single finger', ru: 'Один палец' },
  custom: { en: 'Custom text', ru: 'Свой текст' }
};

export const DIFFICULTY_LABELS: Record<Difficulty, { en: string; ru: string }> = {
  beginner: { en: 'Beginner', ru: 'Начальный' },
  intermediate: { en: 'Intermediate', ru: 'Средний' },
  advanced: { en: 'Advanced', ru: 'Продвинутый' }
};

export const MODE_LABELS: Record<VizMode, { en: string; ru: string; hintEn: string; hintRu: string }> = {
  guidance: {
    en: 'Finger guidance',
    ru: 'Подсказка пальцев',
    hintEn: 'Every key is coloured by its finger',
    hintRu: 'Все клавиши окрашены по пальцам'
  },
  live: {
    en: 'Live keyboard',
    ru: 'Живая клавиатура',
    hintEn: 'Only real key presses are animated',
    hintRu: 'Анимируются только нажатия'
  },
  training: {
    en: 'Training',
    ru: 'Тренировка',
    hintEn: 'Next key and finger are highlighted',
    hintRu: 'Подсвечены следующая клавиша и палец'
  },
  combined: {
    en: 'Combined',
    ru: 'Комбинированный',
    hintEn: 'Finger colours, target key and live presses',
    hintRu: 'Цвета пальцев, цель и нажатия'
  },
  minimal: {
    en: 'Minimal',
    ru: 'Минимальный',
    hintEn: 'Compact, low-distraction overlay',
    hintRu: 'Компактный и незаметный оверлей'
  }
};

export const THEME_LABELS: Record<ThemeMode, { en: string; ru: string }> = {
  dark: { en: 'Dark', ru: 'Тёмная' },
  light: { en: 'Light', ru: 'Светлая' },
  system: { en: 'System', ru: 'Системная' }
};

export function categoryLabel(category: ExerciseCategory, lang: Lang): string {
  return CATEGORY_LABELS[category][lang];
}

export function difficultyLabel(difficulty: Difficulty, lang: Lang): string {
  return DIFFICULTY_LABELS[difficulty][lang];
}

export const LANGUAGE_LABELS: Record<Lang, string> = {
  en: 'English',
  ru: 'Русский'
};
