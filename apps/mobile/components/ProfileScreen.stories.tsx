import type { Meta, StoryObj } from '@storybook/react-native-web-vite';

import { ProfileScreen } from './ProfileScreen';

const meta = { title: 'App/Profile', component: ProfileScreen } satisfies Meta<typeof ProfileScreen>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Overview: Story = {};
