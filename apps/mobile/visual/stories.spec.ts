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
    if (id.startsWith('discovery-screen--')) await page.clock.setFixedTime(new Date('2027-09-25T12:00:00Z'));
    await page.goto(`/iframe.html?id=${id}&viewMode=story`);
    await page.locator('#storybook-root > *').first().waitFor();
    // Fonts load through expo-font after mount, and SymbolView loads its glyph font lazily.
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => document.fonts.ready);
    await expect(page).toHaveScreenshot(`${id}.png`, { fullPage: true });
  });
}

test('discovery Event Type pills combine selections and keep City-wide counts stable', async ({ page }) => {
  await page.goto('/iframe.html?id=discovery-screen--filtered-sections&viewMode=story');
  const dinner = page.getByRole('checkbox', { name: 'Dinner, 2 Events' });
  const drink = page.getByRole('checkbox', { name: 'Drink, 2 Events' });

  expect((await dinner.boundingBox())?.height).toBeLessThanOrEqual(56);
  await expect(dinner).toHaveAttribute('aria-checked', 'true');
  await expect(drink).toHaveAttribute('aria-checked', 'false');
  await page.getByRole('textbox', { name: 'Search Events' }).fill('');
  await drink.click();
  await expect(drink).toHaveAttribute('aria-checked', 'true');
  await expect(dinner).toHaveAttribute('aria-label', 'Dinner, 2 Events');
  await expect(page.getByText('Dinner', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Drink', { exact: true }).first()).toBeVisible();
});

test('discovery Event Type pills display their City-wide counts', async ({ page }) => {
  await page.goto('/iframe.html?id=discovery-screen--event-list&viewMode=story');
  await expect(page.getByRole('checkbox', { name: 'Dinner, 2 Events' })).toContainText('2');
});

test('discovery Event Type pills are alphabetized by their displayed labels', async ({ page }) => {
  await page.goto('/iframe.html?id=discovery-screen--event-list&viewMode=story');
  await expect(page.getByRole('checkbox', { name: 'Dinner, 2 Events' })).toBeVisible();
  const labels = await page.getByRole('checkbox').allTextContents();
  expect(labels).toEqual([...labels].sort((left, right) => left.localeCompare(right)));
});

test('discovery search does not match the selected City name', async ({ page }) => {
  await page.goto('/iframe.html?id=discovery-screen--event-list&viewMode=story');
  await page.getByRole('button', { name: 'Search events' }).click();
  await page.getByRole('textbox', { name: 'Search Events' }).fill('London');
  await expect(page.getByRole('heading', { name: 'No Events match your search and Event Types' })).toBeVisible();
});

test('background revalidation keeps the loaded Events on screen', async ({ page }) => {
  await page.addInitScript(() => {
    const observedWindow = window as Window & { loadingEventsShown?: boolean };
    observedWindow.loadingEventsShown = false;
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (node instanceof HTMLElement && (node.getAttribute('aria-label') === 'Loading Events' || node.querySelector('[aria-label="Loading Events"]'))) {
            observedWindow.loadingEventsShown = true;
          }
        }
      }
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
  });
  await page.goto('/iframe.html?id=discovery-screen--background-refresh&viewMode=story');
  await expect(page.getByRole('heading', { name: 'Happening Soon' })).toBeVisible();
  await page.evaluate(() => { (window as Window & { loadingEventsShown?: boolean }).loadingEventsShown = false; });
  await page.getByRole('button', { name: 'Refresh data' }).click();
  await expect(page.getByText('Catalog version 2')).toBeVisible();
  await page.waitForTimeout(350);
  await expect(page.getByLabel('Loading Events')).toHaveCount(0);
  expect(await page.evaluate(() => (window as Window & { loadingEventsShown?: boolean }).loadingEventsShown)).toBe(false);
  await expect(page.getByRole('heading', { name: 'Happening Soon' })).toBeVisible();
});

test('Happening Soon Events also remain in the complete grouped list', async ({ page }) => {
  await page.goto('/iframe.html?id=discovery-screen--happening-soon-with-grouped-duplicate&viewMode=story');

  await expect(page.getByRole('heading', { name: 'Happening Soon' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'View Other details' }).filter({ hasText: 'Soho' })).toHaveCount(2);
});

test('discovery omits Happening Soon when no Events start in the next 72 hours', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-09-25T12:00:00Z'));
  await page.goto('/iframe.html?id=discovery-screen--no-happening-soon&viewMode=story');

  await expect(page.getByRole('heading', { name: 'Happening Soon' })).toHaveCount(0);
});

test('selected City opens Find City and Cancel preserves discovery refinements', async ({ page }) => {
  await page.goto('/iframe.html?id=discovery-screen--filtered-sections&viewMode=story');
  await page.getByRole('button', { name: 'Change city from London, United Kingdom' }).click();
  await expect(page.getByRole('heading', { name: /Meet people around the world/ })).toBeVisible();
  await page.getByRole('radio', { name: /^Paris, France,/ }).click();
  await page.getByRole('button', { name: 'Cancel' }).click();

  await expect(page.getByRole('textbox', { name: 'Search Events' })).toHaveValue('dinn');
  await expect(page.getByRole('checkbox', { name: /Dinner/ })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('button', { name: 'Change city from London, United Kingdom' })).toBeVisible();
  await page.getByRole('button', { name: 'Change city from London, United Kingdom' }).click();
  await expect(page.getByRole('radio', { name: /^London, United Kingdom,/ }).first()).toHaveAttribute('aria-checked', 'true');
});

test('City radios announce their Event Counts', async ({ page }) => {
  await page.goto('/iframe.html?id=discovery-find-city--initial&viewMode=story');
  await expect(page.getByRole('radio', { name: /^London, United Kingdom, \d+ Events?$/ })).toBeVisible();
});

test('Chat is an explicit painted door', async ({ page }) => {
  await page.goto('/iframe.html?id=app-chat--not-implemented&viewMode=story');
  await expect(page.getByRole('heading', { name: 'Not implemented' })).toBeVisible();
});

test('booking actions show a Not implemented toast', async ({ page }) => {
  await page.goto('/iframe.html?id=app-events--empty&viewMode=story');
  await page.getByRole('button', { name: 'Book my spot' }).click();
  await expect(page.getByText('Not implemented', { exact: true })).toBeVisible();
});

test('notification bell shows a Not implemented toast', async ({ page }) => {
  await page.goto('/iframe.html?id=discovery-screen--event-list&viewMode=story');
  await page.getByRole('button', { name: 'Notifications' }).click();
  await expect(page.getByText('Not implemented', { exact: true })).toBeVisible();
});

test('a failed City save keeps the draft open and preserves the previous City', async ({ page }) => {
  await page.goto('/iframe.html?id=discovery-screen--typing-search&viewMode=story');
  await page.getByRole('button', { name: 'Change city from London, United Kingdom' }).click();
  await page.getByRole('radio', { name: /^Paris, France/ }).click();
  await page.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByText('Could not save your city. Please try again.')).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('button', { name: 'Change city from London, United Kingdom' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Search Events' })).toHaveValue('dinn');
});

test('cancelling City selection preserves the discovery scroll position', async ({ page }) => {
  await page.goto('/iframe.html?id=discovery-screen--event-list&viewMode=story');
  const run = page.getByRole('button', { name: 'View Run details' });
  await run.scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: 'Change city from London, United Kingdom' }).click();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(run).toBeInViewport();
});

test('discovery requires a new City when the saved City disappears from the catalog', async ({ page }) => {
  await page.goto('/iframe.html?id=discovery-screen--removed-city&viewMode=story');
  await expect(page.getByRole('button', { name: 'Change city from London, United Kingdom' })).toBeVisible();
  await page.getByRole('button', { name: 'Refresh catalog' }).click();
  await expect(page.getByRole('heading', { name: /Meet people around the world/ })).toBeVisible();
});

test('discovery requires a City when the saved City is absent at startup', async ({ page }) => {
  await page.goto('/iframe.html?id=discovery-screen--empty&viewMode=story');
  await expect(page.getByRole('heading', { name: /Meet people around the world/ })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Search Events' })).toHaveCount(0);
});

test('discovery does not show all Cities while the saved City query is pending', async ({ page }) => {
  await page.goto('/iframe.html?id=discovery-screen--pending-city-query&viewMode=story');
  await page.waitForTimeout(500);
  await expect(page.getByLabel('Loading Events')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Search Events' })).toHaveCount(0);
});

test('Event details provide an accessible close action', async ({ page }) => {
  await page.goto('/iframe.html?id=discovery-event-details--upcoming&viewMode=story');
  await expect(page.getByRole('button', { name: 'Close Event details' })).toBeVisible();
});

test('confirming a different City clears search and Event Type refinements', async ({ page }) => {
  await page.goto('/iframe.html?id=discovery-screen--filtered-sections&viewMode=story');
  await page.getByRole('button', { name: 'Change city from London, United Kingdom' }).click();
  await page.getByRole('radio', { name: /^Paris, France,/ }).click();
  await page.getByRole('button', { name: 'Confirm' }).click();

  await expect(page.getByRole('button', { name: 'Change city from Paris, France' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Search Events' })).toHaveValue('');
  await expect(page.getByRole('checkbox', { name: 'Dinner, 2 Events' })).toHaveAttribute('aria-checked', 'false');
});

test('confirming the current City clears search and Event Type refinements', async ({ page }) => {
  await page.goto('/iframe.html?id=discovery-screen--filtered-sections&viewMode=story');
  await page.getByRole('button', { name: 'Change city from London, United Kingdom' }).click();
  await page.getByRole('button', { name: 'Confirm' }).click();

  await expect(page.getByRole('button', { name: 'Change city from London, United Kingdom' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Search Events' })).toHaveValue('');
  await expect(page.getByRole('checkbox', { name: 'Dinner, 2 Events' })).toHaveAttribute('aria-checked', 'false');
});

test('empty discovery can clear search without changing City or Event Type', async ({ page }) => {
  await page.goto('/iframe.html?id=discovery-screen--no-results-with-recovery&viewMode=story');
  await page.getByRole('button', { name: 'Clear search' }).first().click();

  await expect(page.getByRole('textbox', { name: 'Search Events' })).toHaveValue('');
  await expect(page.getByRole('checkbox', { name: /Dinner/ })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('button', { name: 'Change city from London, United Kingdom' })).toBeVisible();
});

test('empty discovery can clear Event Types without changing City or search', async ({ page }) => {
  await page.goto('/iframe.html?id=discovery-screen--no-results-with-recovery&viewMode=story');
  await page.getByRole('button', { name: 'Clear Event Type filters' }).click();

  await expect(page.getByRole('textbox', { name: 'Search Events' })).toHaveValue('concert');
  await expect(page.getByRole('button', { name: 'Change city from London, United Kingdom' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Dinner, 2 Events' })).toHaveAttribute('aria-checked', 'false');
});
