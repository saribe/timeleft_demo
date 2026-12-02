import type { Meta, StoryObj } from '@storybook/react-native-web-vite';

import { DiscoveryPlaceholder } from './DiscoveryPlaceholder';

const meta = {
  title: 'Discovery/Placeholder',
  component: DiscoveryPlaceholder,
} satisfies Meta<typeof DiscoveryPlaceholder>;

export default meta;

export const Default: StoryObj<typeof meta> = {};
