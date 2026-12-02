import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

type StoryIndex = { entries: Record<string, { id: string; type: 'story' | 'docs' }> };

const index: StoryIndex = JSON.parse(
  readFileSync(join(__dirname, '..', 'storybook-static', 'index.json'), 'utf8'),
);
const stories = Object.values(index.entries).filter((entry) => entry.type === 'story');

test('the Storybook build contains stories', () => {
  expect(stories.length).toBeGreaterThan(0);
});

for (const { id } of stories) {
  test(id, async ({ page }) => {
    await page.goto(`/iframe.html?id=${id}&viewMode=story`);
    await page.locator('#storybook-root > *').first().waitFor();
    // Fonts load through expo-font after mount, and SymbolView loads its glyph font lazily.
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => document.fonts.ready);
    await expect(page).toHaveScreenshot(`${id}.png`, { fullPage: true });
  });
}
