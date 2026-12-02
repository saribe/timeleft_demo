import { expect, test } from '@playwright/test';

test('browser fetch, Cache API and Web Worker adapters satisfy their contracts', async ({ page }) => {
  await page.goto('/test/browser/index.html');

  await expect.poll(() => page.evaluate(() => typeof window.browserContractApi)).toBe('object');
  await page.evaluate(() => window.browserContractApi.run());
});
