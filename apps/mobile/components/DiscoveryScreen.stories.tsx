import type { Meta, StoryObj } from '@storybook/react-native-web-vite';
import type { EventCatalog } from '@timeleft/events-core';

import { CatalogProvider } from '@/catalog/CatalogProvider';
import { fakeCatalog, readyCatalog } from '@/catalog/fake-catalog';
import { browseEvents } from '@/catalog/story-events';

import { DiscoveryScreen } from './DiscoveryScreen';

function DiscoveryWith({ catalog }: { catalog: EventCatalog }) {
  return (
    <CatalogProvider catalog={catalog}>
      <DiscoveryScreen />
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
export const Loading: Story = { args: { catalog: fakeCatalog({ status: 'loading' }) } };
export const Error: Story = {
  args: { catalog: fakeCatalog({ status: 'error', message: 'Network request failed' }) },
};
