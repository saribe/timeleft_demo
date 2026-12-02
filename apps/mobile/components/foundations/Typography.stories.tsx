import type { Meta, StoryObj } from '@storybook/react-native-web-vite';
import { Text, View } from 'react-native';

import { typeVariants, type TypeVariant } from '@/theme/typography';

const SAMPLE = 'Dinner in Lisbon, Thursday 20:00';

function TypeSpecimen({ variant }: { variant: TypeVariant }) {
  return (
    <View className="gap-xxs">
      <Text className="type-caption text-content-tertiary">{variant}</Text>
      <Text className={`type-${variant} text-content`}>{SAMPLE}</Text>
    </View>
  );
}

const meta = {
  title: 'Foundations/Typography',
  component: TypeSpecimen,
  render: ({ variant }) => (
    <View className="grow bg-canvas p-md">
      <TypeSpecimen variant={variant} />
    </View>
  ),
} satisfies Meta<typeof TypeSpecimen>;

export default meta;

type Story = StoryObj<typeof meta>;

export const DisplayMd: Story = { args: { variant: 'display-md' } };
export const DisplaySm: Story = { args: { variant: 'display-sm' } };
export const DisplayXs: Story = { args: { variant: 'display-xs' } };
export const TitleScreen: Story = { args: { variant: 'title-screen' } };
export const TitleScreenMd: Story = { args: { variant: 'title-screen-md' } };
export const TitleScreenSm: Story = { args: { variant: 'title-screen-sm' } };
export const TitleSection: Story = { args: { variant: 'title-section' } };
export const TitleSubsection: Story = { args: { variant: 'title-subsection' } };
export const TitleBody: Story = { args: { variant: 'title-body' } };
export const TitleBodyStrong: Story = { args: { variant: 'title-body-strong' } };
export const TitleGroup: Story = { args: { variant: 'title-group' } };
export const BodyLg: Story = { args: { variant: 'body-lg' } };
export const BodyLgStrong: Story = { args: { variant: 'body-lg-strong' } };
export const Body: Story = { args: { variant: 'body' } };
export const BodyStrong: Story = { args: { variant: 'body-strong' } };
export const Caption: Story = { args: { variant: 'caption' } };
export const Link: Story = { args: { variant: 'link' } };
export const LinkLg: Story = { args: { variant: 'link-lg' } };

export const AllVariants: Story = {
  args: { variant: 'body' },
  render: () => (
    <View className="grow gap-md bg-canvas p-md">
      {(Object.keys(typeVariants) as TypeVariant[]).map((variant) => (
        <TypeSpecimen key={variant} variant={variant} />
      ))}
    </View>
  ),
};
