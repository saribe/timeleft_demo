import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import { builtinModules } from 'node:module';

// ADR-0001: the core must run unchanged on React Native, browsers, Node and Deno.
const platformImports = {
  paths: builtinModules.map((name) => ({
    name,
    message: 'events-core is platform-agnostic: inject Node capabilities through a port.',
  })),
  patterns: [
    { group: ['node:*'], message: 'events-core is platform-agnostic: inject Node capabilities through a port.' },
    { group: ['react-native', 'react-native-*', '@react-native/*', '@react-native-*/*'], message: 'events-core must not import React Native.' },
    { group: ['expo', 'expo-*', '@expo/*'], message: 'events-core must not import Expo.' },
    { group: ['react', 'react-dom', 'react/*', 'react-dom/*'], message: 'events-core must not import React.' },
    { group: ['jsr:*', 'npm:*', 'https://*', 'http://*', '@std/*'], message: 'events-core must not import Deno specifiers.' },
  ],
};

const platformGlobals = [
  'window', 'document', 'navigator', 'localStorage', 'sessionStorage', 'indexedDB', 'caches', 'location',
  'process', 'Buffer', 'require', 'module', '__dirname', '__filename', 'global', 'setImmediate',
  'Deno', 'Bun',
].map((name) => ({ name, message: `events-core is platform-agnostic: '${name}' must arrive through a port.` }));

export default tseslint.config(
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', platformImports],
      'no-restricted-globals': ['error', ...platformGlobals],
    },
  },
);
