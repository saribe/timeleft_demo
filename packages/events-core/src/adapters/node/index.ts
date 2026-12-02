import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import type { CacheStore } from '../../ports.ts';

/**
 * A cache store on the Node filesystem (ADR-0012): per key, the raw body as one file and a JSON
 * sidecar with the headers and storage time. The sidecar is removed first and written last, so a
 * body without a readable sidecar never counts as cached.
 */
export function createFsCacheStore(directory: string): CacheStore {
  const paths = (key: string) => {
    const base = join(directory, encodeURIComponent(key));
    return { body: `${base}.body`, meta: `${base}.meta.json` };
  };

  async function replace(path: string, content: string) {
    await writeFile(`${path}.tmp`, content, 'utf8');
    await rename(`${path}.tmp`, path);
  }

  return {
    async get(key) {
      const { body, meta } = paths(key);
      try {
        const { headers, storedAt } = JSON.parse(await readFile(meta, 'utf8'));
        return { body: await readFile(body, 'utf8'), headers, storedAt };
      } catch {
        return undefined;
      }
    },
    async put(key, { body, headers, storedAt }) {
      const files = paths(key);
      await mkdir(directory, { recursive: true });
      await rm(files.meta, { force: true });
      await replace(files.body, body);
      await replace(files.meta, JSON.stringify({ headers, storedAt }));
    },
  };
}
