import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const babel = require('@babel/core') as {
  transformFileSync(
    filename: string,
    options: { presets: unknown[]; plugins: unknown[]; sourceMaps: boolean },
  ): { code?: string } | null;
};

describe('Ingestion Pipeline worklet portability', () => {
  test('the Worklets Babel plugin compiles and evaluates the Ingestion Pipeline', () => {
    const output = babel.transformFileSync(fileURLToPath(new URL('../src/ingestion/ingest.ts', import.meta.url)), {
      presets: [require('@babel/preset-typescript')],
      plugins: [[require('react-native-worklets/plugin'), { disableSourceMaps: true }]],
      sourceMaps: false,
    })?.code;

    assert.ok(output, 'the Worklets Babel plugin must produce code');
    assert.match(output, /__workletHash/);

    // Loading the compiled module catches worklet helper ordering/TDZ failures.
    // Value imports are supplied or stripped so this is a self-contained evaluation.
    const evaluable = output
      .replace(
        /import\s*\{\s*foldName\s*\}\s*from\s*['"][^'"]+['"];\s*/,
        'const foldName = (value) => value;\n',
      )
      .replace(/import\s*\{\s*BOOKED_UNKNOWN\s*\}\s*from\s*['"][^'"]+['"];\s*/, 'const BOOKED_UNKNOWN = -1;\n')
      .replaceAll('export ', '');
    (globalThis as typeof globalThis & { global: typeof globalThis }).global = globalThis;
    assert.doesNotThrow(() => new Function(evaluable)());
  });
});
