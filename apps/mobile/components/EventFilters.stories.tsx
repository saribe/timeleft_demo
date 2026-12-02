import type { Meta, StoryObj } from '@storybook/react-native-web-vite';
import type { Selection } from '@timeleft/events-core';
import { useState } from 'react';

import { EventFilters } from './EventFilters';

const facets = {
  countries: [{ value: 'France', count: 12 }, { value: 'United Kingdom', count: 20 }],
  cities: [{ value: 'London', count: 20 }],
  zones: [{ value: 'Soho', count: 8 }, { value: 'Shoreditch', count: 12 }],
  types: [{ value: 'brunch', count: 5 }, { value: 'dinner', count: 15 }],
};

function FilterSheet() {
  const [selection, setSelection] = useState<Selection>({
    city: 'London',
    zones: ['Soho'],
    types: ['dinner'],
    dateWindow: 'this-week',
    spotsLeftOnly: true,
    sort: 'soonest',
  });
  return <EventFilters selection={selection} facets={facets} onChange={setSelection} />;
}

const meta = { title: 'Discovery/Filters', component: FilterSheet } satisfies Meta<typeof FilterSheet>;
export default meta;
type Story = StoryObj<typeof meta>;

export const FilterSheetAndChips: Story = {};
export const ActiveCountBadge: Story = {};
