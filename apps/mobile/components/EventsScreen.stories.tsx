import type { Meta, StoryObj } from '@storybook/react-native-web-vite';

import { EventsScreen } from './EventsScreen';

const meta = { title: 'App/Events', component: EventsScreen } satisfies Meta<typeof EventsScreen>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {};
