import { View } from 'react-native';

const PLACEHOLDER_ROWS = 8;

/** A text line's box at its variant's line height, with a bar inside it. */
function Line({ heightClassName, widthClassName }: { heightClassName: string; widthClassName: string }) {
  return (
    <View className={`justify-center ${heightClassName}`}>
      <View className={`h-xs rounded-full bg-skeleton ${widthClassName}`} />
    </View>
  );
}

/** Mirrors `EventRow` box for box, so the list doesn't shift when Events arrive. */
export function EventRowSkeleton() {
  return (
    <View className="flex-row items-center gap-sm rounded-card-row bg-surface p-sm">
      <View className="h-badge w-badge rounded-badge bg-skeleton" />
      <View className="flex-1">
        <Line heightClassName="h-lg" widthClassName="w-1/3" />
        <Line heightClassName="h-[22px]" widthClassName="w-1/2" />
        <Line heightClassName="h-[22px]" widthClassName="w-1/4" />
      </View>
      <View className="items-end">
        <Line heightClassName="h-[22px]" widthClassName="w-5xl" />
        <Line heightClassName="h-[18px]" widthClassName="w-4xl" />
      </View>
    </View>
  );
}

/** Mirrors `StatusSummary`: the total, then one chip per Event Status. */
function StatusSummarySkeleton() {
  return (
    <View className="gap-xs px-screen-x pb-xs pt-sm">
      <Line heightClassName="h-lg" widthClassName="w-5xl" />
      <View className="flex-row gap-xs">
        {Array.from({ length: 4 }, (_, chip) => (
          <View key={chip} className="h-badge flex-1 rounded-sm bg-skeleton" />
        ))}
      </View>
    </View>
  );
}

export function EventListSkeleton() {
  return (
    <View accessibilityLabel="Loading Events" accessibilityState={{ busy: true }} className="flex-1 bg-canvas">
      <StatusSummarySkeleton />
      <View className="gap-xs px-screen-x">
        {Array.from({ length: PLACEHOLDER_ROWS }, (_, row) => (
          <EventRowSkeleton key={row} />
        ))}
      </View>
    </View>
  );
}
