/**
 * "Filtro avancado" da Central: opcoes e comportamento com resultado vazio.
 *
 * Read-only: nao grava nada. Serve para montar uma regressao de lista vazia
 * que independa do volume de dados gravado no ambiente.
 */
import { openAuthenticated, settle } from './session.mjs';

const BASE = 'https://cnm-borba.sasi.net';

const { browser, page } = await openAuthenticated();

for (const rota of ['rematriculas', 'transferencias']) {
  console.log(`\n\n############ ${rota} ############`);

  await page.goto(`${BASE}/provider/educacao/${rota}`, { waitUntil: 'domcontentloaded' });
  await settle(page, 2000);

  await page.locator('button[aria-label="Filtro avançado"]').click();
  await page.waitForTimeout(1200);

  const dlg = page.locator('[role="dialog"]').last();
  const temDlg = await dlg.count();
  const raiz = temDlg ? dlg : page.locator('body');

  console.log('--- TEXTO DO FILTRO ---');
  console.log((await raiz.innerText()).slice(0, 1200));

  console.log('\n--- COMBOBOXES ---');
  console.log(JSON.stringify(await raiz.evaluate((r) => {
    const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
    const labelOf = (el) => {
      const aria = el.getAttribute('aria-label');
      if (aria) return aria;
      if (el.id) { const l = r.querySelector(`label[for="${CSS.escape(el.id)}"]`); if (l) return t(l); }
      const p = el.closest('div'); if (p) { const l = p.querySelector('label'); if (l) return t(l); }
      return null;
    };
    return Array.from(r.querySelectorAll('[role="combobox"], select')).map((el) => ({
      label: labelOf(el), text: t(el).slice(0, 40),
    }));
  }), null, 1));

  await page.screenshot({ path: `qa/screenshots/45-${rota}-filtro.png` });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);
}

await browser.close();
