import type { Meta, StoryObj } from '@storybook/react-native-web-vite';

import { ChatScreen } from './ChatScreen';

const meta = { title: 'App/Chat', component: ChatScreen } satisfies Meta<typeof ChatScreen>;
export default meta;
type Story = StoryObj<typeof meta>;

export const NotImplemented: Story = {};
