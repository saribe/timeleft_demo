import type { SymbolViewProps } from 'expo-symbols';

import { colors } from './colors';

/**
 * The Event Type style map: the only place UI code names an Event Type
 * (ADR-0014). Event Type is an open vocabulary, so any type not listed here
 * gets the neutral style and a title-cased label.
 */

export type EventTypeStyle = {
  label: string;
  tileClassName: string;
  glyphColor: string;
  glyph: SymbolViewProps['name'];
};

type CategoryStyle = Omit<EventTypeStyle, 'label'>;

const dinner: CategoryStyle = {
  tileClassName: 'bg-category-dinner-bg',
  glyphColor: colors.category.dinner.fg,
  glyph: { ios: 'fork.knife', android: 'restaurant', web: 'restaurant' },
};

const drinks: CategoryStyle = {
  tileClassName: 'bg-category-drinks-bg',
  glyphColor: colors.category.drinks.fg,
  glyph: { ios: 'wineglass', android: 'local_bar', web: 'local_bar' },
};

const coffee: CategoryStyle = {
  tileClassName: 'bg-category-coffee-bg',
  glyphColor: colors.category.coffee.fg,
  glyph: { ios: 'cup.and.saucer', android: 'coffee', web: 'coffee' },
};

const walk: CategoryStyle = {
  tileClassName: 'bg-category-walk-bg',
  glyphColor: colors.category.walk.fg,
  glyph: { ios: 'figure.run', android: 'directions_run', web: 'directions_run' },
};

const neutral: CategoryStyle = {
  tileClassName: 'bg-category-neutral-bg',
  glyphColor: colors.category.neutral.fg,
  glyph: { ios: 'sparkles', android: 'event', web: 'event' },
};

const knownTypes: Record<string, CategoryStyle> = {
  dinner,
  drink: drinks,
  brunch: coffee,
  run: walk,
};

export const KNOWN_EVENT_TYPES = Object.keys(knownTypes);

function titleCase(type: string) {
  return type
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(' ');
}

export function eventTypeStyle(type: string): EventTypeStyle {
  const key = type.trim().toLowerCase() || 'other';
  return { label: titleCase(key), ...(knownTypes[key] ?? neutral) };
}
