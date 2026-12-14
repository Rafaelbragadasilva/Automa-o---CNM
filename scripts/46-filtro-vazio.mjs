/**
 * Filtro por status que nao existe na aba -> lista vazia. Serve de base para
 * a regressao BOR-EXP-001 (paginação "1 de 1" em lista sem registros).
 *
 * Read-only.
 */
import { openAuthenticated, settle } from './session.mjs';

const BASE = 'https://cnm-borba.sasi.net';

const { browser, page } = await openAuthenticated();

for (const rota of ['rematriculas', 'transferencias']) {
  console.log(`\n\n############ ${rota} ############`);

  await page.goto(`${BASE}/provider/educacao/${rota}`, { waitUntil: 'domcontentloaded' });
  await settle(page, 2000);

  await page.locator('button[aria-label="Filtro avançado"]').click();
  await page.waitForTimeout(1000);

  const dlg = page.locator('[role="dialog"]').last();
  const status = dlg.locator('[role="combobox"]').nth(1);
  await status.click();
  await page.waitForTimeout(700);
  const opcoes = await page.locator('[role="option"]').allInnerTexts();
  console.log('--- OPCOES DE STATUS ---');
  console.log(JSON.stringify(opcoes));

  // escolhe um status que nao ocorre na aba
  const alvo = opcoes.find((o) => /cancelad/i.test(o)) ?? opcoes[opcoes.length - 1];
  console.log('escolhido:', alvo);
  await page.locator('[role="option"]').filter({ hasText: alvo }).first().click();
  await page.waitForTimeout(400);

  await dlg.getByRole('button', { name: 'Aplicar' }).click();
  await page.waitForTimeout(2000);

  const info = await page.evaluate(() => {
    const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
    const corpo = t(document.body);
    const pag = Array.from(document.querySelectorAll('div'))
      .map((d) => t(d))
      .find((x) => /Mostrando/.test(x) && x.length < 80);
    return {
      mensagemVazia: /Nenhuma rematrícula|Nenhuma transferência/i.test(corpo)
        ? (corpo.match(/Nenhuma [a-zà-ú]+[^.]*\./i) || [])[0]
        : null,
      paginacao: pag ?? null,
      linhas: document.querySelectorAll('table tbody tr').length,
      trecho: corpo.slice(corpo.indexOf('Exportar'), corpo.indexOf('Exportar') + 300),
    };
  });

  console.log('--- APOS APLICAR STATUS ---');
  console.log(JSON.stringify(info, null, 1));
  await page.screenshot({ path: `qa/screenshots/46-${rota}-filtro-vazio.png` });
}

await browser.close();
