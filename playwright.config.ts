import { defineConfig, devices } from '@playwright/test'

const BASE_URL = 'http://localhost:4175'

// A machine with no locale at all (a bare container) cannot write a Hebrew file name, and every
// download is then called "download". Give the browser a UTF-8 locale when none is set.
if (!process.env.LC_ALL && !process.env.LANG) process.env.LC_ALL = 'C.UTF-8'
// The browser's own date field follows the interface language, not the page's locale: on Linux that is
// this variable. Without it, screenshots show dates the American way.
if (!process.env.LANGUAGE) process.env.LANGUAGE = 'he_IL'

// The tests run against the production build served by `vite preview`: the same files Vercel serves,
// with the same content security policy. Chromium plays all three devices, so one browser download is enough.
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: BASE_URL,
    locale: 'he-IL',
    timezoneId: 'Asia/Jerusalem',
    trace: 'off',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'npx vite build && npx vite preview --port 4175 --strictPort',
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  projects: [
    { name: 'iphone', use: { ...devices['iPhone 13'], browserName: 'chromium' } },
    { name: 'android', use: { ...devices['Pixel 7'] } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
  ],
})
