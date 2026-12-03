import type { Meta, StoryObj } from '@storybook/react-native-web-vite';
import type { EventCatalog } from '@timeleft/events-core';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { CatalogProvider } from '@/catalog/CatalogProvider';
import { createMemoryCityPreference } from '@/catalog/city-preference';
import { fakeCatalog, readyCatalog } from '@/catalog/fake-catalog';
import { browseEvents } from '@/catalog/story-events';

import { DiscoveryScreen } from './DiscoveryScreen';

function DiscoveryWith({
  catalog,
  search,
  types,
  city,
  country = 'United Kingdom',
  failWrites = false,
}: {
  catalog: EventCatalog;
  search?: string;
  types?: readonly string[];
  city?: string;
  country?: string;
  failWrites?: boolean;
}) {
  const [preference] = useState(() => {
    const store = createMemoryCityPreference(city ? { city, country } : undefined);
    return failWrites ? { ...store, setCity: async () => { throw new globalThis.Error('Storage unavailable'); } } : store;
  });
  return (
    <CatalogProvider catalog={catalog}>
      <DiscoveryScreen
        initialSearch={search}
        initialTypes={types}
        initialCity={city ? { city, country } : undefined}
        cityPreference={preference}
      />
    </CatalogProvider>
  );
}

const meta = {
  title: 'Discovery/Screen',
  component: DiscoveryWith,
} satisfies Meta<typeof DiscoveryWith>;

export default meta;

type Story = StoryObj<typeof meta>;

export const EventList: Story = { args: { catalog: readyCatalog(browseEvents), city: 'London' } };
export const BackgroundRefresh: Story = {
  args: { catalog: readyCatalog(browseEvents), city: 'London' },
  render: () => {
    function BackgroundRefreshStory() {
      const [runtime] = useState(() => {
        const base = readyCatalog(browseEvents);
        let currentState = base.getState();
        const listeners = new Set<() => void>();
        const catalog = {
          ...base,
          getState: () => currentState,
          subscribe(listener: () => void) {
            listeners.add(listener);
            return () => listeners.delete(listener);
          },
          async query(selection: Parameters<EventCatalog['query']>[0]) {
            await new Promise((resolve) => setTimeout(resolve, 250));
            return base.query(selection);
          },
        } satisfies EventCatalog;
        return {
          catalog,
          refresh() {
            if (currentState.status === 'ready') currentState = {
              ...currentState,
              catalogVersion: currentState.catalogVersion + 1,
              statusVersion: currentState.statusVersion + 1,
            };
            listeners.forEach((listener) => listener());
          },
        };
      });
      const [cityPreference] = useState(() => createMemoryCityPreference({ city: 'London', country: 'United Kingdom' }));
      const [version, setVersion] = useState(1);
      return (
        <View className="flex-1">
          <Pressable accessibilityRole="button" className="p-sm" onPress={() => { runtime.refresh(); setVersion((current) => current + 1); }}>
            <Text>Refresh data</Text>
          </Pressable>
          <Text>Catalog version {version}</Text>
          <CatalogProvider catalog={runtime.catalog}>
            <DiscoveryScreen cityPreference={cityPreference} />
          </CatalogProvider>
        </View>
      );
    }
    return <BackgroundRefreshStory />;
  },
};
export const HappeningSoonWithGroupedDuplicate: Story = { args: { catalog: readyCatalog(browseEvents), city: 'London' } };
export const NoHappeningSoon: Story = {
  args: {
    catalog: readyCatalog(browseEvents.filter((event) => event.id !== 'evt_207').map((event) =>
      event.status === 'upcoming' ? { ...event, startTime: Date.now() + 10 * 24 * 60 * 60_000 } : event,
    )),
    city: 'London',
  },
};
export const Empty: Story = { args: { catalog: readyCatalog([]), city: 'London' } };
export const TypingSearch: Story = { args: { catalog: readyCatalog(browseEvents), search: 'dinn', city: 'London', failWrites: true } };
export const NoSearchResults: Story = { args: { catalog: readyCatalog(browseEvents), search: 'concert', city: 'London' } };
export const MultiSelectedTypes: Story = {
  args: { catalog: readyCatalog(browseEvents), city: 'London', types: ['dinner', 'drink'] },
};
export const FilteredSections: Story = {
  args: { catalog: readyCatalog(browseEvents), city: 'London', types: ['dinner'], search: 'dinn' },
};
export const ChangedCity: Story = { args: { catalog: readyCatalog(browseEvents), city: 'Paris', country: 'France' } };
export const NoResultsWithRecovery: Story = {
  args: { catalog: readyCatalog(browseEvents), city: 'London', types: ['dinner'], search: 'concert' },
};
export const RemovedCity: Story = {
  args: { catalog: readyCatalog(browseEvents) },
  render: () => {
    function RemovedCityStory() {
      const [catalog, setCatalog] = useState(() => readyCatalog(browseEvents));
      const [cityPreference] = useState(() => createMemoryCityPreference({ city: 'London', country: 'United Kingdom' }));
      return (
        <View className="flex-1">
          <Pressable accessibilityRole="button" onPress={() => setCatalog(readyCatalog(browseEvents.filter((event) => event.city !== 'London')))}>
            <Text>Refresh catalog</Text>
          </Pressable>
          <CatalogProvider catalog={catalog}>
            <DiscoveryScreen cityPreference={cityPreference} />
          </CatalogProvider>
        </View>
      );
    }
    return <RemovedCityStory />;
  },
};
export const PendingCityQuery: Story = {
  args: { catalog: readyCatalog(browseEvents) },
  render: () => {
    function PendingCityQueryStory() {
      const [catalog] = useState(() => {
        const base = readyCatalog(browseEvents);
        return { ...base, query: (selection) => selection?.city ? new Promise(() => {}) : base.query(selection) } satisfies EventCatalog;
      });
      const [cityPreference] = useState(() => {
        const preference = createMemoryCityPreference({ city: 'London', country: 'United Kingdom' });
        return { ...preference, getCity: async () => {
          await new Promise((resolve) => setTimeout(resolve, 100));
          return preference.getCity();
        } };
      });
      return <CatalogProvider catalog={catalog}><DiscoveryScreen cityPreference={cityPreference} /></CatalogProvider>;
    }
    return <PendingCityQueryStory />;
  },
};
export const Refreshing: Story = { args: { catalog: readyCatalog(browseEvents, { revalidating: true }), city: 'London' } };
export const UpdatedHoursAgo: Story = {
  args: { catalog: readyCatalog(browseEvents, { lastUpdatedAt: Date.now() - 3 * 60 * 60_000 }), city: 'London' },
};
export const OfflineWithStaleCache: Story = {
  args: { catalog: readyCatalog(browseEvents, { lastUpdatedAt: Date.now() - 3 * 60 * 60_000, offline: true }), city: 'London' },
};
export const Loading: Story = { args: { catalog: fakeCatalog({ status: 'loading' }) } };
export const Error: Story = {
  args: { catalog: fakeCatalog({ status: 'error', message: 'Network request failed' }) },
};
