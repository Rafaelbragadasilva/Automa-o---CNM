import { chromium } from 'playwright';
import { env } from './env.mjs';

export const SASI_URL = env('SASI_URL', 'https://cnm-borba.sasi.net/provider/login');
export const SASI_EMAIL = env('SASI_EMAIL');
export const SASI_PASS = env('SASI_PASS');

/** Cria browser + context autenticado. A sessao vive so em memoria. */
export async function openAuthenticated({ headless = true, viewport = { width: 1600, height: 1000 } } = {}) {
  const browser = await chromium.launch({ headless });
  const context = await browser.newContext({
    locale: 'pt-BR',
    timezoneId: 'America/Manaus',
    viewport,
  });
  const page = await context.newPage();
  await login(page);
  return { browser, context, page };
}

/**
 * Detecta se o React ja hidratou a pagina.
 * Sem isso, o form submit cai no modo nativo GET e a senha vira query string.
 */
export async function login(page, attempts = 4) {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    await page.goto(SASI_URL, { waitUntil: 'domcontentloaded' });

    // espera a hidratacao do React antes de submeter
    try {
      await page.waitForFunction(
        () => {
          const el = document.querySelector('#login-email');
          if (!el) return false;
          return Object.keys(el).some(
            (k) => k.startsWith('__reactProps$') || k.startsWith('__reactFiber$')
          );
        },
        { timeout: 15000 }
      );
    } catch {
      // segue mesmo assim; o retry abaixo cobre
    }

    await page.fill('#login-email', SASI_EMAIL);
    await page.fill('#login-password', SASI_PASS);
    await page.click('button[type="submit"]');

    // Se Submit nativo aconteceu, a senha vaza na URL. Detecta e aborta o retry.
    await page.waitForTimeout(1200);
    if (page.url().includes('password=')) {
      console.warn(`[login] tentativa ${attempt}: submissao nativa (senha na URL) - refazendo`);
      await page.goto(SASI_URL, { waitUntil: 'domcontentloaded' });
      continue;
    }

    try {
      await page.waitForURL((u) => !u.pathname.includes('/login'), { timeout: 25000 });
      await page.waitForTimeout(2500);
      return page.url();
    } catch {
      console.warn(`[login] tentativa ${attempt}: nao saiu do /login - refazendo`);
    }
  }
  throw new Error(`LOGIN FALHOU apos ${attempts} tentativas. url=${page.url()}`);
}

/** Navega preservando a sessao SPA (sem reload completo). */
export async function go(page, path) {
  const base = SASI_URL.replace(/\/provider\/login$/, '');
  const target = path.startsWith('http') ? path : base + path;
  await page.evaluate((href) => {
    window.history.pushState({}, '', href);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, target);
  await page.waitForTimeout(1200);
  await settle(page);
  return page.url();
}

/** Espera a rede acalmar e um pequeno settle. */
export async function settle(page, ms = 1200) {
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(ms);
}

/** Coleta controles visiveis na pagina. */
export async function dumpControls(page) {
  return page.evaluate(() => {
    const vis = (el) => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
    const desc = (el) => ({
      tag: el.tagName.toLowerCase(),
      type: el.getAttribute('type'),
      text: (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 90),
      name: el.getAttribute('name'),
      id: el.id,
      placeholder: el.getAttribute('placeholder'),
      role: el.getAttribute('role'),
      testid: el.getAttribute('data-testid'),
      aria: el.getAttribute('aria-label'),
      cls: (el.getAttribute('class') || '').slice(0, 90),
    });
    return {
      links: Array.from(document.querySelectorAll('a')).filter(vis).map(desc),
      buttons: Array.from(document.querySelectorAll('button')).filter(vis).map(desc),
      inputs: Array.from(document.querySelectorAll('input,select,textarea')).filter(vis).map(desc),
    };
  });
}
