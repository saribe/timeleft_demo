import { SymbolView } from 'expo-symbols';
import { View } from 'react-native';

import { eventTypeStyle } from '@/theme/event-types';

const GLYPH_SIZE = 24;

export function EventTypeTile({ type }: { type: string }) {
  const style = eventTypeStyle(type);
  return (
    <View
      accessibilityLabel={style.label}
      className={`h-badge w-badge items-center justify-center rounded-badge ${style.tileClassName}`}>
      <SymbolView name={style.glyph} tintColor={style.glyphColor} size={GLYPH_SIZE} />
    </View>
  );
}
