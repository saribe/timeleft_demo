import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { useCatalog, useCatalogState } from '@/catalog/CatalogProvider';
import { EventDetails, EventUnavailable } from '@/components/EventDetails';
import { EventListSkeleton } from '@/components/EventListSkeleton';

/** A route contains only an Event id, so details always reflect the current Event Catalog. */
export default function EventDetailsRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const catalog = useCatalog();
  const state = useCatalogState();
  const router = useRouter();
  const [openedAt] = useState(() => Date.now());

  if (state.status === 'empty' || state.status === 'loading') return <EventListSkeleton />;

  const event = typeof id === 'string' ? catalog.lookup(id) : undefined;
  if (!event && state.status === 'ready' && state.revalidating) return <EventListSkeleton />;
  if (!event) return <EventUnavailable onBrowse={() => router.dismissTo('/')} />;

  return <EventDetails event={event} now={openedAt} onClose={() => router.dismissTo('/')} />;
}
