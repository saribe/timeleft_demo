import type { Meta, StoryObj } from '@storybook/react-native-web-vite';
import type { EventCatalog } from '@timeleft/events-core';

import { CatalogProvider } from '@/catalog/CatalogProvider';
import { createMemoryCityPreference } from '@/catalog/city-preference';
import { readyCatalog } from '@/catalog/fake-catalog';
import { browseEvents } from '@/catalog/story-events';

import { FindCityScreen } from './FindCityScreen';

function FindCityWith({
  catalog,
  savedCity,
  search,
}: {
  catalog: EventCatalog;
  savedCity?: { city: string; country: string };
  search?: string;
}) {
  return (
    <CatalogProvider catalog={catalog}>
      <FindCityScreen cityPreference={createMemoryCityPreference(savedCity)} initialSearch={search} />
    </CatalogProvider>
  );
}

const meta = {
  title: 'Discovery/Find city',
  component: FindCityWith,
} satisfies Meta<typeof FindCityWith>;

export default meta;

type Story = StoryObj<typeof meta>;

const cities = [
  ...browseEvents,
  { ...browseEvents[0]!, id: 'evt_lisbon', city: 'Lisbon', country: 'Portugal' },
  { ...browseEvents[1]!, id: 'evt_springfield_ca', city: 'Springfield', country: 'Canada' },
  { ...browseEvents[2]!, id: 'evt_springfield_us', city: 'Springfield', country: 'United States' },
];

export const Initial: Story = { args: { catalog: readyCatalog(cities) } };
export const Pinned: Story = {
  args: { catalog: readyCatalog(cities), savedCity: { city: 'London', country: 'United Kingdom' } },
};
export const Filtered: Story = {
  args: { catalog: readyCatalog(cities), savedCity: { city: 'London', country: 'United Kingdom' }, search: 'lis' },
};
export const CountryExpanded: Story = {
  args: { catalog: readyCatalog(cities), search: 'port' },
};
export const DuplicateName: Story = {
  args: { catalog: readyCatalog(cities), search: 'springfield' },
};
export const DisabledConfirm: Story = { args: { catalog: readyCatalog(cities) } };
