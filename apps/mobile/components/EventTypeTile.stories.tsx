import type { Meta, StoryObj } from '@storybook/react-native-web-vite';
import { Text, View } from 'react-native';

import { eventTypeStyle, KNOWN_EVENT_TYPES } from '@/theme/event-types';

import { EventTypeTile } from './EventTypeTile';

function LabelledTile({ type }: { type: string }) {
  return (
    <View className="flex-row items-center gap-sm">
      <EventTypeTile type={type} />
      <Text className="type-body-lg-strong text-content">{eventTypeStyle(type).label}</Text>
    </View>
  );
}

const meta = {
  title: 'Event Type/Tile',
  component: EventTypeTile,
  render: ({ type }) => (
    <View className="grow bg-canvas p-md">
      <LabelledTile type={type} />
    </View>
  ),
} satisfies Meta<typeof EventTypeTile>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Dinner: Story = { args: { type: 'dinner' } };
export const Drink: Story = { args: { type: 'drink' } };
export const Brunch: Story = { args: { type: 'brunch' } };
export const Run: Story = { args: { type: 'run' } };
export const UnknownType: Story = { args: { type: 'wine tasting' } };
export const Other: Story = { args: { type: 'other' } };

export const AllTypes: Story = {
  args: { type: 'dinner' },
  render: () => (
    <View className="grow gap-md bg-canvas p-md">
      {[...KNOWN_EVENT_TYPES, 'wine tasting', 'other'].map((type) => (
        <LabelledTile key={type} type={type} />
      ))}
    </View>
  ),
};
