import type { CacheStore } from '@timeleft/events-core';
import { Directory, File, Paths } from 'expo-file-system';

/**
 * The React Native cache store (ADR-0012): per key, the raw body as one file and a JSON sidecar with
 * the headers and storage time. The sidecar is deleted first and written last, so a body without a
 * readable sidecar never counts as cached. It lives in the OS cache directory: if the OS purges it,
 * the next launch is just a cold start, and it stays out of device backups.
 */
export function createFileCacheStore(directory = new Directory(Paths.cache, 'event-catalog')): CacheStore {
  const file = (key: string, suffix: string) => new File(directory, `${encodeURIComponent(key)}${suffix}`);

  async function replace(key: string, suffix: string, content: string) {
    const temporary = file(key, `${suffix}.tmp`);
    temporary.create({ overwrite: true });
    await temporary.write(content);
    await temporary.move(file(key, suffix), { overwrite: true });
  }

  return {
    async get(key) {
      try {
        const meta = file(key, '.meta.json');
        const body = file(key, '.body');
        if (!meta.exists || !body.exists) return undefined;
        const { headers, storedAt } = JSON.parse(await meta.text());
        return { body: await body.text(), headers, storedAt };
      } catch {
        return undefined;
      }
    },
    async put(key, { body, headers, storedAt }) {
      directory.create({ intermediates: true, idempotent: true });
      const meta = file(key, '.meta.json');
      if (meta.exists) meta.delete();
      await replace(key, '.body', body);
      await replace(key, '.meta.json', JSON.stringify({ headers, storedAt }));
    },
  };
}
