import { chromium } from 'playwright';
import { env } from './env.mjs';

const URL = env('SASI_URL', 'https://cnm-borba.sasi.net/provider/login');
const EMAIL = env('SASI_EMAIL');
const PASS = env('SASI_PASS');

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ locale: 'pt-BR', viewport: { width: 1600, height: 1000 } });
const page = await context.newPage();

// Apenas metodo/status/url das chamadas de auth. NUNCA o corpo (contem token).
const authReqs = [];
page.on('response', (r) => {
  if (r.url().includes('/api/auth')) {
    authReqs.push(`${r.status()} ${r.request().method()} ${r.url().replace('https://cnm-borba.sasi.net', '')}`);
  }
});

await page.goto(URL, { waitUntil: 'domcontentloaded' });
await page.fill('#login-email', EMAIL);
await page.fill('#login-password', PASS);
await page.click('button[type="submit"]');
await page.waitForTimeout(6000);

console.log('URL apos submit:', page.url());
console.log('\n=== CHAMADAS DE AUTH (sem corpo) ===');
console.log(authReqs.join('\n'));

console.log('\n=== COOKIES (sem valores) ===');
console.log(
  JSON.stringify(
    (await context.cookies()).map((c) => ({
      name: c.name,
      domain: c.domain,
      path: c.path,
      httpOnly: c.httpOnly,
      secure: c.secure,
      sameSite: c.sameSite,
      expiraEm: c.expires ? new Date(c.expires * 1000).toISOString() : 'session',
      tamanhoValor: String(c.value).length,
    })),
    null,
    1
  )
);

console.log('\n=== STORAGE (apenas chaves) ===');
console.log(
  JSON.stringify(
    {
      localStorage: await page.evaluate(() => Object.keys(localStorage)),
      sessionStorage: await page.evaluate(() => Object.keys(sessionStorage)),
    },
    null,
    1
  )
);

console.log('\n=== ALERTAS ===');
console.log(
  JSON.stringify(
    await page.evaluate(() =>
      Array.from(document.querySelectorAll('[role="alert"]')).map((e) =>
        (e.innerText || '').trim().slice(0, 150)
      )
    ),
    null,
    1
  )
);

// Testa se um reload preserva a sessao
console.log('\n=== TESTE DE RELOAD ===');
await page.goto('https://cnm-borba.sasi.net/provider/educacao/matriculas', {
  waitUntil: 'domcontentloaded',
});
await page.waitForTimeout(5000);
console.log('URL apos reload:', page.url());
console.log(
  'ainda no login?',
  await page.locator('#login-email').count() > 0
);

await browser.close();
