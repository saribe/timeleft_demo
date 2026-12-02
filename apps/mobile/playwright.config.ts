import { defineConfig } from '@playwright/test';

if (!process.env.TIMELEFT_VISUAL_IN_DOCKER) {
  throw new Error(
    'Visual regression baselines are only valid inside the pinned Docker image (ADR-0015). Run `pnpm test:visual` instead.',
  );
}

const port = 6007;

export default defineConfig({
  testDir: 'visual',
  snapshotPathTemplate: '{testDir}/__screenshots__/{arg}{ext}',
  forbidOnly: true,
  retries: 0,
  updateSnapshots: 'none',
  reporter: 'list',
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    locale: 'en-GB',
    timezoneId: 'UTC',
  },
  expect: {
    toHaveScreenshot: { animations: 'disabled', caret: 'hide' },
  },
  webServer: {
    command: `http-server storybook-static -p ${port} -a 127.0.0.1 -s -c-1`,
    url: `http://127.0.0.1:${port}/index.json`,
    reuseExistingServer: false,
  },
});
