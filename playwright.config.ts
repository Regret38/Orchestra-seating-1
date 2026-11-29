import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 30000,
  fullyParallel: false,
  workers: 1,
  use: { baseURL: 'http://127.0.0.1:4173', trace: 'retain-on-failure', launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {} },
  projects: [
    { name: 'desktop', testIgnore: /ipad\.spec\.ts/, use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', testIgnore: /ipad\.spec\.ts/, use: { ...devices['Pixel 7'], defaultBrowserType: 'chromium' } },
    // iPad Safari(WebKit) 전용 검사. 크롬 계열에서 안 보이는 Safari 화면 문제를 잡는다.
    { name: 'ipad', testMatch: /ipad\.spec\.ts/, use: { ...devices['iPad Pro 11'] } },
  ],
  webServer: { command: 'npm run dev:demo -- --host 127.0.0.1 --port 4173 --strictPort', url: 'http://127.0.0.1:4173', reuseExistingServer: !process.env.CI },
});
