/**
 * FASE 5 — duas rematriculas e duas transferencias.
 *
 * Alunos matriculados: AIR1, AIR2, AIR3.
 * - rematricula: AIR1 e AIR2
 * - transferencia: AIR3 e AIR1 (testa a regra de pedido em aberto entre
 *   tipos diferentes)
 *
 * GRAVA: 2 rematriculas + 2 transferencias.
 */
import { openAuthenticated } from './session.mjs';
import { ALUNOS, UNIDADE_DESTINO } from './airao-dados.mjs';
import { criarRematricula, criarTransferencia } from './airao-ui.mjs';

const { browser, page } = await openAuthenticated();

console.log('=== FASE 5: rematriculas e transferencias ===');

for (const tag of ['AIR1', 'AIR2']) {
  const aluno = ALUNOS.find((a) => a.tag === tag);
  console.log(`\n--- rematricula ${tag} ---`);
  try {
    await criarRematricula(page, aluno.nome);
  } catch (e) {
    console.log(`  FALHOU rematricula ${tag}: ${String(e).slice(0, 700)}`);
    await page.screenshot({ path: `qa/screenshots/81-airao-erro-remat-${tag}.png` }).catch(() => {});
  }
}

for (const tag of ['AIR3', 'AIR1']) {
  const aluno = ALUNOS.find((a) => a.tag === tag);
  console.log(`\n--- transferencia ${tag} ---`);
  try {
    await criarTransferencia(page, aluno.nome, UNIDADE_DESTINO);
  } catch (e) {
    console.log(`  FALHOU transferencia ${tag}: ${String(e).slice(0, 700)}`);
    await page.screenshot({ path: `qa/screenshots/81-airao-erro-transf-${tag}.png` }).catch(() => {});
  }
}

await browser.close();
