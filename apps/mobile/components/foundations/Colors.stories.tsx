import type { Meta, StoryObj } from '@storybook/react-native-web-vite';
import { Text, View } from 'react-native';

import { colors } from '@/theme/colors';

type Role = keyof typeof colors;
type Tokens = string | { readonly [name: string]: Tokens };

function flatten(prefix: string, tokens: Tokens): [string, string][] {
  if (typeof tokens === 'string') return [[prefix, tokens]];
  return Object.entries(tokens).flatMap(([name, value]) =>
    flatten(name === 'DEFAULT' ? prefix : `${prefix}-${name}`, value),
  );
}

function ColorRoles({ roles }: { roles: Role[] }) {
  return (
    <View className="grow gap-xs bg-canvas p-md">
      {roles
        .flatMap((role) => flatten(role, colors[role]))
        .map(([name, value]) => (
          <View key={name} className="flex-row items-center gap-sm">
            <View
              className="h-button-md w-button-md rounded-sm border-thin border-line"
              style={{ backgroundColor: value }}
            />
            <View>
              <Text className="type-body-strong text-content">{name}</Text>
              <Text className="type-caption text-content-secondary">{value}</Text>
            </View>
          </View>
        ))}
    </View>
  );
}

const meta = {
  title: 'Foundations/Colour roles',
  component: ColorRoles,
} satisfies Meta<typeof ColorRoles>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Backgrounds: Story = { args: { roles: ['canvas', 'surface', 'overlay', 'skeleton', 'accent'] } };
export const Content: Story = { args: { roles: ['content'] } };
export const Lines: Story = { args: { roles: ['line'] } };
export const Status: Story = { args: { roles: ['status'] } };
export const Categories: Story = { args: { roles: ['category'] } };
