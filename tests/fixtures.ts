import { test as base, expect, type Page, type BrowserContext, type Locator } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Carrega o .env do projeto. Nao usa dotenv para manter as dependencias minimas.
 * Valores ja presentes no ambiente tem precedencia.
 */
function loadEnvFile(file = resolve(process.cwd(), '.env')) {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const eq = t.indexOf('=');
    if (eq === -1) continue;
    const key = t.slice(0, eq).trim();
    let val = t.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = val;
  }
}
loadEnvFile();

export const SASI = {
  loginUrl: process.env.SASI_URL ?? 'https://cnm-borba.sasi.net/provider/login',
  email: process.env.SASI_EMAIL ?? '',
  password: process.env.SASI_PASS ?? '',
  base: (process.env.SASI_URL ?? 'https://cnm-borba.sasi.net/provider/login').replace(
    /\/provider\/login$/,
    ''
  ),
};

export const CENTRAL = '/provider/educacao/matriculas';
export const REDE = '/provider/educacao/unidades';

/**
 * Aguarda a hidratacao do React.
 *
 * Sem isso, o <form> de login faz submit nativo (GET) e a senha vaza na query
 * string da URL. Ver scripts/session.mjs e o achado de seguranca documentado.
 */
async function waitForHydration(page: Page) {
  await page.waitForFunction(
    () => {
      const el = document.querySelector('#login-email');
      if (!el) return false;
      return Object.keys(el).some(
        (k) => k.startsWith('__reactProps$') || k.startsWith('__reactFiber$')
      );
    },
    { timeout: 20000 }
  );
}

/** Autentica no console SASI. Retenta se o form fizer submit nativo. */
export async function login(page: Page, attempts = 4): Promise<void> {
  for (let i = 1; i <= attempts; i++) {
    await page.goto(SASI.loginUrl, { waitUntil: 'domcontentloaded' });
    await waitForHydration(page).catch(() => undefined);

    await page.fill('#login-email', SASI.email);
    await page.fill('#login-password', SASI.password);
    await page.click('button[type="submit"]');
    await page.waitForTimeout(1200);

    // Submit nativo: a senha foi parar na URL. Descarta e refaz.
    if (page.url().includes('password=')) {
      await page.goto(SASI.loginUrl, { waitUntil: 'domcontentloaded' });
      continue;
    }

    const ok = await page
      .waitForURL((u) => !u.pathname.includes('/login'), { timeout: 25000 })
      .then(() => true)
      .catch(() => false);
    if (ok) {
      await page.waitForTimeout(2000);
      return;
    }
  }
  throw new Error(`Login falhou apos ${attempts} tentativas.`);
}

export interface SasiFixtures {
  sasi: {
    /** Vai para uma rota interna preservando a sessao. */
    go: (path: string) => Promise<void>;
    login: () => Promise<void>;
  };
}

/**
 * Abre uma aba da Central e espera o marcador dela aparecer.
 *
 * A navegacao completa recarrega o app, que rotaciona o token de sessao em
 * `POST /api/auth/refresh`. Se outra navegacao comecar enquanto essa
 * rotacao esta em andamento, a sessao morre e o console volta para o login
 * — o helper refaz o login e repete a navegacao.
 */
export async function abrirAba(
  page: Page,
  base: string,
  path: string,
  marcador: Locator,
  tentativas = 3
): Promise<void> {
  for (let tentativa = 1; tentativa <= tentativas; tentativa++) {
    await page.goto(`${base}${path}`, { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle').catch(() => undefined);
    await page.waitForTimeout(1200);

    if (page.url().includes('/login')) {
      if (tentativa === tentativas) {
        throw new Error(
          `Sessao perdida ao abrir ${path} e o login nao se recuperou.`
        );
      }
      console.warn(`[navegar] sessao perdida em ${path}; refazendo o login`);
      await login(page);
      continue;
    }

    try {
      await marcador.waitFor({ state: 'visible', timeout: 20000 });
      return;
    } catch {
      if (tentativa === tentativas) {
        throw new Error(`Marcador da aba ${path} nao apareceu: ${marcador}`);
      }
      console.warn(`[navegar] ${path} nao renderizou; refazendo o login`);
      await login(page);
    }
  }
}

/**
 * Fixture `sasi` com sessao autenticada.
 * A sessao e criada uma vez por worker (a API usa cookies httpOnly).
 */
export const test = base.extend<SasiFixtures>({
  sasi: async ({ page, context }, use) => {
    await login(page);

    const go = async (path: string) => {
      await page.goto(`${SASI.base}${path}`, { waitUntil: 'domcontentloaded' });
      await page.waitForLoadState('networkidle').catch(() => undefined);
      await page.waitForTimeout(800);
    };

    await use({ go, login: () => login(page) });
  },
});

export { expect };
