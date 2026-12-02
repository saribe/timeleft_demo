import type { Preview } from '@storybook/react-native-web-vite';
import { useFonts } from 'expo-font';

import '../global.css';
import { fontSources } from '../theme/typography';

const preview: Preview = {
  parameters: {
    layout: 'fullscreen',
  },
  decorators: [
    (Story) => {
      const [loaded] = useFonts(fontSources());
      return loaded ? <Story /> : <></>;
    },
  ],
};

export default preview;
