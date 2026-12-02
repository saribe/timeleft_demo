import type { Meta, StoryObj } from '@storybook/react-native-web-vite';
import { DEFAULT_EVENT_STATUSES } from '@timeleft/events-core';
import { View } from 'react-native';

import { StatusSummary } from './StatusSummary';

const meta = {
  title: 'Discovery/Status Summary',
  component: StatusSummary,
  render: (args) => (
    <View className="grow bg-canvas">
      <StatusSummary {...args} />
    </View>
  ),
  args: {
    summary: { total: 1190, upcoming: 625, live: 1, past: 560, cancelled: 4 },
    selected: DEFAULT_EVENT_STATUSES,
    onToggle: () => {},
  },
} satisfies Meta<typeof StatusSummary>;

export default meta;

type Story = StoryObj<typeof meta>;

export const UpcomingAndLive: Story = {};
export const PastAndCancelledChosen: Story = { args: { selected: ['past', 'cancelled'] } };
export const NoStatusChosen: Story = { args: { selected: [] } };
export const OneEvent: Story = { args: { summary: { total: 1, upcoming: 0, live: 1, past: 0, cancelled: 0 } } };
