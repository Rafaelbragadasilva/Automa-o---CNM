/**
 * FASE 1 — cria a unidade nova (ativa) com turmas em 2026 e 2027.
 *
 * GRAVA: 1 unidade QA AUTO + 2 turmas (2026 e 2027).
 */
import { openAuthenticated } from './session.mjs';
import { UNIDADE } from './airao-dados.mjs';
import { adicionarTurma, criarUnidade } from './airao-ui.mjs';

const { browser, page } = await openAuthenticated();

console.log('=== FASE 1: unidade ===');
await criarUnidade(page, UNIDADE);

// turma de 2027: pre-requisito da rematrícula dos alunos desta unidade
await adicionarTurma(page, UNIDADE.nome, {
  anoLetivo: UNIDADE.anoRematricula,
  serie: UNIDADE.serie,
  turno: UNIDADE.turno,
  capacidade: UNIDADE.capacidade,
});

// conferindo a ficha
await page.goto(`${process.env.SASI_URL.replace('/provider/login', '')}/provider/educacao/unidades`, {
  waitUntil: 'domcontentloaded',
});
await page.waitForTimeout(2500);
await page.getByText(UNIDADE.nome, { exact: false }).first().click();
await page.waitForTimeout(1800);
await page.locator('button, [role="tab"]').filter({ hasText: 'Turmas e vagas' }).first().click();
await page.waitForTimeout(1800);

const ficha = await page.locator('[role="dialog"]').last().innerText();
console.log('\n=== ficha da unidade ===\n' + ficha.slice(0, 900));
await page.screenshot({ path: 'qa/screenshots/76-airao-unidade.png' });

await browser.close();
