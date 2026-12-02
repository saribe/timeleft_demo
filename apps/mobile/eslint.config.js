const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

const designTokens = require('./eslint/design-tokens');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'storybook-static/*', 'test-results/*', 'playwright-report/*'],
  },
  {
    files: ['app/**/*.{ts,tsx}', 'components/**/*.{ts,tsx}'],
    plugins: { 'design-tokens': designTokens },
    rules: {
      'design-tokens/no-raw-colors': 'error',
      'design-tokens/no-font-family': 'error',
    },
  },
]);
