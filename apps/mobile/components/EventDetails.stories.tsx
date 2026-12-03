import type { Meta, StoryObj } from '@storybook/react-native-web-vite';
import type { EventView } from '@timeleft/events-core';

import {
  cancelledBrunch,
  fullDrink,
  liveDinner,
  openDinner,
  pastRun,
  unknownBookedRun,
} from '@/catalog/story-events';

import { EventDetails, EventUnavailable } from './EventDetails';

const meta = {
  title: 'Discovery/Event Details',
  component: EventDetails,
  args: { now: Date.UTC(2027, 8, 24, 12), onClose: () => {} },
} satisfies Meta<typeof EventDetails>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Upcoming: Story = { args: { event: openDinner } };
export const Live: Story = { args: { event: liveDinner } };
export const Past: Story = { args: { event: pastRun } };
export const Cancelled: Story = { args: { event: cancelledBrunch } };
export const Full: Story = { args: { event: fullDrink } };
export const UnknownAvailability: Story = { args: { event: unknownBookedRun } };

export const Unavailable: StoryObj<{ event?: EventView }> = {
  render: () => <EventUnavailable onBrowse={() => {}} />,
};
