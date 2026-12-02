import type { Meta, StoryObj } from '@storybook/react-native-web-vite';
import type { EventCatalog, EventStatus } from '@timeleft/events-core';

import { CatalogProvider } from '@/catalog/CatalogProvider';
import { fakeCatalog, readyCatalog } from '@/catalog/fake-catalog';
import { browseEvents } from '@/catalog/story-events';

import { DiscoveryScreen } from './DiscoveryScreen';

function DiscoveryWith({
  catalog,
  statuses,
  search,
  city,
}: {
  catalog: EventCatalog;
  statuses?: readonly EventStatus[];
  search?: string;
  city?: string;
}) {
  return (
    <CatalogProvider catalog={catalog}>
      <DiscoveryScreen initialStatuses={statuses} initialSearch={search} initialCity={city} />
    </CatalogProvider>
  );
}

const meta = {
  title: 'Discovery/Screen',
  component: DiscoveryWith,
} satisfies Meta<typeof DiscoveryWith>;

export default meta;

type Story = StoryObj<typeof meta>;

export const EventList: Story = { args: { catalog: readyCatalog(browseEvents) } };
export const SectionedListAllCities: Story = { args: { catalog: readyCatalog(browseEvents) } };
export const SectionedListSingleCity: Story = { args: { catalog: readyCatalog(browseEvents), city: 'London' } };
export const Empty: Story = { args: { catalog: readyCatalog([]) } };
export const TypingSearch: Story = { args: { catalog: readyCatalog(browseEvents), search: 'dinn' } };
export const NoSearchResults: Story = { args: { catalog: readyCatalog(browseEvents), search: 'concert' } };
export const PastAndCancelledChosen: Story = {
  args: { catalog: readyCatalog(browseEvents), statuses: ['past', 'cancelled'] },
};
export const EmptyResultWithReset: Story = {
  args: { catalog: readyCatalog(browseEvents), statuses: [] },
};
export const Refreshing: Story = { args: { catalog: readyCatalog(browseEvents, { revalidating: true }) } };
export const UpdatedHoursAgo: Story = {
  args: { catalog: readyCatalog(browseEvents, { lastUpdatedAt: Date.now() - 3 * 60 * 60_000 }) },
};
export const OfflineWithStaleCache: Story = {
  args: { catalog: readyCatalog(browseEvents, { lastUpdatedAt: Date.now() - 3 * 60 * 60_000, offline: true }) },
};
export const Loading: Story = { args: { catalog: fakeCatalog({ status: 'loading' }) } };
export const Error: Story = {
  args: { catalog: fakeCatalog({ status: 'error', message: 'Network request failed' }) },
};
