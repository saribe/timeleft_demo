import type { Meta, StoryObj } from '@storybook/react-native-web-vite';
import type { EventView } from '@timeleft/events-core';
import { View } from 'react-native';

import { CatalogProvider } from '@/catalog/CatalogProvider';
import { readyCatalog } from '@/catalog/fake-catalog';
import {
  cancelledBrunch,
  fullDrink,
  liveDinner,
  openDinner,
  pastRun,
  unknownBookedRun,
  unknownTypeEvent,
} from '@/catalog/story-events';

import { EventRow } from './EventRow';

function RowFor({ event }: { event: EventView }) {
  return (
    <CatalogProvider catalog={readyCatalog([event])}>
      <View className="grow bg-canvas p-screen-x">
        <EventRow index={0} />
      </View>
    </CatalogProvider>
  );
}

const meta = {
  title: 'Discovery/Event Row',
  component: RowFor,
} satisfies Meta<typeof RowFor>;

export default meta;

type Story = StoryObj<typeof meta>;

export const SpotsLeft: Story = { args: { event: openDinner } };
export const Full: Story = { args: { event: fullDrink } };
export const UnknownEventType: Story = { args: { event: unknownTypeEvent } };
export const BookedUnknown: Story = { args: { event: unknownBookedRun } };
export const Live: Story = { args: { event: liveDinner } };
export const Past: Story = { args: { event: pastRun } };
export const Cancelled: Story = { args: { event: cancelledBrunch } };
