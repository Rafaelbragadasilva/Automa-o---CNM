/**
 * Occupação das turmas da EMEF Rio Madeira (e das outras unidades com
 * alunos): quantas vagas restam por série/turno/ano.
 *
 * Read-only.
 */
import { openAuthenticated, settle, login } from './session.mjs';

const BASE = 'https://cnm-borba.sasi.net';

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

// ocupacao por unidade (listagem de Alunos)
await ir(page, 'alunos');
const ocupacao = await page.evaluate(() => {
  const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
  const ths = Array.from(document.querySelectorAll('table thead th')).map((e) => t(e));
  const idxU = ths.findIndex((h) => /unidade/i.test(h));
  const idxS = ths.findIndex((h) => /situa/i.test(h));
  const rows = Array.from(document.querySelectorAll('table tbody tr')).map((tr) =>
    Array.from(tr.querySelectorAll('td')).map((td) => t(td))
  );
  const contagem = {};
  rows.forEach((r) => {
    const u = idxU >= 0 ? r[idxU] || '(sem unidade)' : '?';
    const s = idxS >= 0 ? r[idxS] || '' : '';
    const k = `${u} | ${s}`;
    contagem[k] = (contagem[k] ?? 0) + 1;
  });
  return { totalNaPagina: rows.length, contagem };
});
console.log('--- ALUNOS por unidade e situacao (pagina 1) ---');
console.log(JSON.stringify(ocupacao, null, 1));

// turmas de cada unidade com aluno matriculado
const ALVOS = ['EMEF Rio Madeira', 'QA TESTE Borba - Unidade 01'];

await ir(page, 'unidades');
const unidades = await page.evaluate(() => {
  const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
  return Array.from(document.querySelectorAll('table tbody tr')).map((tr) => t(tr.querySelectorAll('td')[0]));
});
console.log('\n--- unidades ---');
console.log(JSON.stringify(unidades, null, 1));

for (const nome of ALVOS) {
  if (!nome) continue;
  await ir(page, 'unidades');
  await page.getByText(nome, { exact: true }).first().click();
  await page.waitForTimeout(1800);
  await page.locator('button, [role="tab"]').filter({ hasText: 'Turmas e vagas' }).first().click();
  await page.waitForTimeout(2000);

  const ficha = page.locator('[role="dialog"]').last();
  const texto = await ficha.innerText();
  console.log(`\n=== ${nome} ===`);
  // linhas da tabela de turmas
  const tabela = await page.evaluate(() => {
    const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
    const tabelas = Array.from(document.querySelectorAll('[role="dialog"] table'));
    return tabelas.map((tb) => ({
      cabecalho: Array.from(tb.querySelectorAll('thead th')).map((e) => t(e)),
      linhas: Array.from(tb.querySelectorAll('tbody tr')).map((tr) =>
        Array.from(tr.querySelectorAll('td')).map((td) => t(td))
      ),
    }));
  });
  console.log(JSON.stringify(tabela, null, 1));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
}

await browser.close();
