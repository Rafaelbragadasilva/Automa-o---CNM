/**
 * Turmas: colunas reais da tabela e como a UI cadastra uma turma.
 *
 * Read-only: consulta a tabela e inspeciona a ficha da unidade.
 */
import { openAuthenticated, settle } from './session.mjs';

const BASE = 'https://cnm-borba.sasi.net';

const { browser, page } = await openAuthenticated();

let auth = null;
page.on('request', (r) => {
  if (r.url().includes('/rest/v1/edu_turmas')) {
    const h = r.headers();
    auth = { apikey: h['apikey'], authorization: h['authorization'] };
  }
});

await page.goto(`${BASE}/provider/educacao/unidades`, { waitUntil: 'domcontentloaded' });
await settle(page, 2500);

const turmas = await page.evaluate(async (a) => {
  const base = 'https://gwrklbvzuhyaslkgxoxh.supabase.co/rest/v1';
  const h = { apikey: a?.apikey, Authorization: a?.authorization, 'Content-Type': 'application/json' };
  const r = await fetch(`${base}/edu_turmas?select=*&order=id`, { headers: h });
  return { status: r.status, body: await r.text() };
}, auth);

console.log('--- TURMAS (todas as colunas) ---');
console.log(turmas.body.slice(0, 4000));

// abre a ficha da unidade EMEF Rio Madeira
console.log('\n\n--- FICHA DA UNIDADE ---');
await page.getByText('EMEF Rio Madeira', { exact: true }).first().click();
await page.waitForTimeout(2500);

console.log((await page.locator('body').innerText()).replace(/\n{2,}/g, '\n').slice(0, 2500));

console.log('\n--- BOTOES DA FICHA ---');
console.log(JSON.stringify(await page.evaluate(() =>
  Array.from(document.querySelectorAll('button'))
    .filter((b) => b.offsetWidth || b.offsetHeight)
    .map((b) => (b.innerText || b.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 45))
), null, 1));

await page.screenshot({ path: 'qa/screenshots/35-ficha-unidade.png', fullPage: false });

await browser.close();
