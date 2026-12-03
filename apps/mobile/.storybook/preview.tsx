import type { Preview } from '@storybook/react-native-web-vite';
import { useFonts } from 'expo-font';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import '../global.css';
import { fontSources } from '../theme/typography';

const preview: Preview = {
  parameters: {
    layout: 'fullscreen',
  },
  decorators: [
    (Story) => {
      const [loaded] = useFonts(fontSources());
      return loaded ? <SafeAreaProvider><Story /></SafeAreaProvider> : <></>;
    },
  ],
};

export default preview;
