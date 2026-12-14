/**
 * Checagens finais, somente leitura:
 * 1. quais unidades tem alunos na listagem (para o teste de filtro);
 * 2. o aluno que foi vinculado a um segundo responsavel continua "principal"
 *    no responsavel original (regra de negocio).
 */
import { openAuthenticated, settle, login } from './session.mjs';

const BASE = 'https://cnm-borba.sasi.net';
const RESP_ORIGEM = process.env.RESP_QA || '';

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

const { browser, page } = await openAuthenticated();

// ---------- 1. unidades com alunos ----------
await ir(page, 'alunos');
const porUnidade = await page.evaluate(() => {
  const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
  const ths = Array.from(document.querySelectorAll('table thead th')).map((e) => t(e));
  const idx = ths.findIndex((h) => /unidade/i.test(h));
  const idxNome = ths.findIndex((h) => /aluno/i.test(h));
  const rows = Array.from(document.querySelectorAll('table tbody tr')).map((tr) =>
    Array.from(tr.querySelectorAll('td')).map((td) => t(td))
  );
  const contagem = {};
  rows.forEach((r) => {
    const u = idx >= 0 ? r[idx] || '(vazio)' : '(sem coluna)';
    contagem[u] = (contagem[u] ?? 0) + 1;
  });
  return {
    cabecalho: ths,
    alunosDaPagina: rows.length,
    porUnidade: contagem,
    // apenas as linhas QA AUTO, com nome
    linhasQA: rows.filter((r) => /QA AUTO/.test(r[idxNome] ?? '')),
  };
});
console.log('--- ALUNOS: distribuicao por unidade (1a pagina) ---');
console.log(JSON.stringify(porUnidade, null, 1));

// ---------- 2. responsavel original do aluno ----------
if (RESP_ORIGEM) {
  await ir(page, 'responsaveis');
  await page.getByPlaceholder('Buscar por nome ou CPF').fill(RESP_ORIGEM);
  await page.waitForTimeout(2500);
  const linhas = await page.evaluate(() => {
    const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
    return Array.from(document.querySelectorAll('table tbody tr')).map((tr) =>
      Array.from(tr.querySelectorAll('td')).map((td) => t(td))
    );
  });
  console.log('\n--- RESPONSAVEL DE ORIGEM (listagem) ---');
  console.log(JSON.stringify(linhas, null, 1));

  if (linhas.length) {
    await page.locator('table tbody tr').first().locator('td').first().click();
    await page.waitForTimeout(2000);
    const ficha = page.locator('[role="dialog"]').last();
    await ficha.getByRole('tab', { name: /Alunos vinculados/i }).click();
    await page.waitForTimeout(1200);
    const painel = await ficha.evaluate((el) => {
      const t = (el2) => (el2.innerText || el2.textContent || '').trim().replace(/\s+/g, ' ');
      return t(el).slice(0, 500);
    });
    console.log('\n--- vinculos no responsavel de origem ---');
    console.log(painel);
  }
}

await browser.close();
