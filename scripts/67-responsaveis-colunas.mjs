/**
 * Alinhamento coluna x celula na listagem de Responsaveis.
 *
 * Read-only; a busca garante que so a linha QA AUTO (sintetica) apareca.
 */
import { openAuthenticated, settle, login } from './session.mjs';

const BASE = 'https://cnm-borba.sasi.net';
const RESP = process.env.RESP_QA || '';

const { browser, page } = await openAuthenticated();

for (let i = 1; i <= 3; i++) {
  await page.goto(`${BASE}/provider/educacao/responsaveis`, { waitUntil: 'domcontentloaded' });
  await settle(page, 2000);
  if (page.url().includes('/login')) {
    await login(page);
    continue;
  }
  break;
}

await page.getByPlaceholder('Buscar por nome ou CPF').fill(RESP);
await page.waitForTimeout(2500);

const tabela = await page.evaluate(() => {
  const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
  const ths = Array.from(document.querySelectorAll('table thead th')).map((e) => t(e));
  const rows = Array.from(document.querySelectorAll('table tbody tr')).map((tr) => ({
    celulas: Array.from(tr.querySelectorAll('td')).map((td) => t(td)),
    html: Array.from(tr.querySelectorAll('td')).map((td) => td.innerHTML.slice(0, 160)),
  }));
  return { ths, rows };
});

console.log(JSON.stringify(tabela, null, 1));

await browser.close();
