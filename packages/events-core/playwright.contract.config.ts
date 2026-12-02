import { defineConfig } from '@playwright/test';

const port = 4174;

export default defineConfig({
  testDir: 'test/browser',
  forbidOnly: true,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    browserName: 'chromium',
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
      ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH }
      : undefined,
  },
  webServer: {
    command: `vite --host 127.0.0.1 --port ${port}`,
    url: `http://127.0.0.1:${port}/test/browser/index.html`,
    reuseExistingServer: false,
  },
});
