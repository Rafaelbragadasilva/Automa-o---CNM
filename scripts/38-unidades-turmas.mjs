/**
 * Turmas das unidades QA (id 18) e da EMEF (id 17): o que existe por ano letivo.
 *
 * Read-only: apenas inspecao da UI.
 */
import { openAuthenticated, settle } from './session.mjs';

const BASE = 'https://cnm-borba.sasi.net';

const { browser, page } = await openAuthenticated();

await page.goto(`${BASE}/provider/educacao/unidades`, { waitUntil: 'domcontentloaded' });
await settle(page, 2000);

for (const nome of ['QA TESTE Borba - Unidade 01', 'QA TESTE Borba - Unidade 02']) {
  console.log(`\n\n############ ${nome} ############`);

  await page.getByText(nome, { exact: true }).first().click();
  await page.waitForTimeout(1500);

  const abas = page.locator('button, [role="tab"]').filter({ hasText: 'Turmas e vagas' }).first();
  if (!(await abas.count())) {
    console.log('sem aba de turmas');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    continue;
  }
  await abas.click();
  await page.waitForTimeout(2000);

  const texto = (await page.locator('body').innerText()).replace(/\n{2,}/g, '\n');
  const i = texto.indexOf('Turmas e vagas');
  console.log(texto.slice(i, i + 1200));

  await page.screenshot({ path: `qa/screenshots/38-${nome.split(' ').pop()}-turmas.png` });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(700);
}

await browser.close();
