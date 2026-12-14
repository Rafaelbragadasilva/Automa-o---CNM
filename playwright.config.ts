import { defineConfig, devices } from '@playwright/test';

const BASE_URL = process.env.SASI_BASE_URL ?? 'https://cnm-borba.sasi.net';

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,

  // Ambiente compartilhado com uma unica conta: serial para nao disparar
  // rate limit no login e nao embaralhar a listagem entre os testes.
  workers: 1,

  // Fluxos reais (login + assistente de 4 etapas + painel de conferencia)
  // sao lentos. 3 min por teste cobre o pior caso.
  timeout: 180_000,
  expect: { timeout: 15_000 },

  reporter: [['list'], ['html', { open: 'never' }]],

  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    locale: 'pt-BR',
    timezoneId: 'America/Manaus',
    actionTimeout: 30000,
    navigationTimeout: 45000,
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
