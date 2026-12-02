import type { StorybookConfig } from '@storybook/react-native-web-vite';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import tailwindcss from 'tailwindcss';
import type { Plugin } from 'vite';

const require = createRequire(import.meta.url);

const SYMBOLS_FONT_MODULE = '@expo-google-fonts/material-symbols/400Regular';

/**
 * SymbolView loads its web glyph font as `{ uri: MaterialSymbols_400Regular }`,
 * which needs the font URL itself, not the module object that Vite's CommonJS
 * interop makes of the package's `require('./….ttf')`.
 */
function symbolsFontAsUrl(): Plugin {
  const fontPath = createRequire(require.resolve('expo-symbols')).resolve(
    `${SYMBOLS_FONT_MODULE}/MaterialSymbols_400Regular.ttf`,
  );
  const id = `\0${SYMBOLS_FONT_MODULE}`;
  return {
    name: 'symbols-font-as-url',
    enforce: 'pre',
    resolveId: (source) => (source === SYMBOLS_FONT_MODULE ? id : null),
    load: (loaded) =>
      loaded === id
        ? `import url from ${JSON.stringify(`${fontPath}?url`)};\nexport const MaterialSymbols_400Regular = url;\n`
        : null,
  };
}

const config: StorybookConfig = {
  stories: ['../components/**/*.stories.@(ts|tsx)'],
  framework: {
    name: '@storybook/react-native-web-vite',
    options: {
      pluginReactOptions: { jsxImportSource: 'nativewind' },
    },
  },
  core: {
    disableTelemetry: true,
  },
  viteFinal: async (viteConfig) => ({
    ...viteConfig,
    plugins: [symbolsFontAsUrl(), ...(viteConfig.plugins ?? [])],
    css: {
      ...viteConfig.css,
      postcss: { plugins: [tailwindcss({ config: fileURLToPath(new URL('../tailwind.config.js', import.meta.url)) })] },
    },
  }),
};

export default config;
