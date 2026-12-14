/**
 * FASE 3 — aprova 3 matrículas (AIR1..AIR3) para a unidade nova e rejeita
 * 2 (AIR4, AIR5) com motivo.
 *
 * GRAVA: 3 matrículas aprovadas (alunos matriculados) + 2 rejeitadas.
 */
import { openAuthenticated } from './session.mjs';
import { ALUNOS } from './airao-dados.mjs';
import { aprovarMatricula, rejeitarMatricula } from './airao-ui.mjs';

const { browser, page } = await openAuthenticated();

console.log('=== FASE 3: aprovar 3 e rejeitar 2 ===');

for (const aluno of ALUNOS.slice(0, 3)) {
  console.log(`\n--- aprovar ${aluno.tag} ---`);
  try {
    await aprovarMatricula(page, aluno.nome);
  } catch (e) {
    console.log(`  FALHOU aprovar ${aluno.tag}: ${String(e).slice(0, 700)}`);
    await page.screenshot({ path: `qa/screenshots/78-airao-erro-aprovar-${aluno.tag}.png` }).catch(() => {});
  }
}

for (const aluno of ALUNOS.slice(3)) {
  console.log(`\n--- rejeitar ${aluno.tag} ---`);
  try {
    await rejeitarMatricula(page, aluno.nome, 'Rejeicao automatizada de teste QA AUTO no tenant Novo Airao.');
  } catch (e) {
    console.log(`  FALHOU rejeitar ${aluno.tag}: ${String(e).slice(0, 700)}`);
    await page.screenshot({ path: `qa/screenshots/78-airao-erro-rejeitar-${aluno.tag}.png` }).catch(() => {});
  }
}

await browser.close();
