/**
 * Inventário do tenant Novo Airão: contagens por aba, unidades e suas
 * turmas com vagas.
 *
 * Read-only. Não despeja PII: só estrutura e contagens.
 */
import { openAuthenticated, settle, login } from './session.mjs';

const BASE = (process.env.SASI_URL ?? 'https://cnm-novo-airao.sasi.net/provider/login').replace(
  /\/provider\/login$/,
  ''
);

const { browser, page } = await openAuthenticated();

async function ir(page, rota) {
  for (let i = 1; i <= 3; i++) {
    await page.goto(`${BASE}/provider/educacao/${rota}`, { waitUntil: 'domcontentloaded' });
    await settle(page, 2000);
    if (page.url().includes('/login')) {
      await login(page);
      continue;
    }
    return;
  }
  throw new Error(`Nao foi possivel abrir ${rota}`);
}

// contagens
for (const rota of ['matriculas', 'rematriculas', 'transferencias', 'alunos', 'responsaveis']) {
  await ir(page, rota);
  const info = await page.evaluate(() => {
    const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
    return {
      linhas: document.querySelectorAll('table tbody tr').length,
      paginacao: t(
        Array.from(document.querySelectorAll('div')).find((d) => /Mostrando/.test(t(d)) && t(d).length < 80) ??
          document.createElement('div')
      ),
      vazio: /Nenhum registro|nenhum registro/i.test(t(document.body)),
    };
  });
  console.log(`${rota}: ${JSON.stringify(info)}`);
}

// unidades e turmas
await ir(page, 'unidades');
const unidades = await page.evaluate(() => {
  const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
  return Array.from(document.querySelectorAll('table tbody tr')).map((tr) => {
    const tds = Array.from(tr.querySelectorAll('td')).map((td) => t(td));
    return { unidade: tds[0], tipo: tds[1], zona: tds[2], ocupacao: tds[4], situacao: tds[5] };
  });
});
console.log('\n--- unidades ---');
console.log(JSON.stringify(unidades, null, 1));

for (const u of unidades) {
  const nome = (u.unidade ?? '').split(' ')[0];
  if (!nome) continue;
  await ir(page, 'unidades');
  await page.getByText(u.unidade.split(' ').slice(0, 3).join(' '), { exact: false }).first().click();
  await page.waitForTimeout(1800);
  await page.locator('button, [role="tab"]').filter({ hasText: 'Turmas e vagas' }).first().click();
  await page.waitForTimeout(2000);

  const tabelas = await page.evaluate(() => {
    const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
    return Array.from(document.querySelectorAll('[role="dialog"] table')).map((tb) => ({
      cabecalho: Array.from(tb.querySelectorAll('thead th')).map((e) => t(e)),
      linhas: Array.from(tb.querySelectorAll('tbody tr')).map((tr) =>
        Array.from(tr.querySelectorAll('td')).map((td) => t(td))
      ),
    }));
  });
  console.log(`\n=== ${nome} - turmas ===`);
  console.log(JSON.stringify(tabelas, null, 1));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
}

await browser.close();
