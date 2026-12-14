/**
 * FASE 2 — cria 5 solicitações de matrícula na Central, todas para a
 * unidade nova.
 *
 * AIR1..AIR3 serão aprovadas (fase 3); AIR4 e AIR5 serão rejeitadas.
 *
 * GRAVA: 5 solicitações de matrícula + 5 pré-cadastros de aluno.
 */
import { openAuthenticated } from './session.mjs';
import { ALUNOS, UNIDADE } from './airao-dados.mjs';
import { criarMatricula } from './airao-ui.mjs';

const { browser, page } = await openAuthenticated();

console.log('=== FASE 2: matriculas ===');

for (const aluno of ALUNOS) {
  console.log(`\n--- ${aluno.tag} (${aluno.nome}) ---`);
  try {
    const r = await criarMatricula(
      page,
      aluno,
      UNIDADE.nome,
      UNIDADE.serie,
      UNIDADE.turno,
      UNIDADE.anoMatricula
    );
    console.log(`  protocolo: ${r.protocolo}`);
  } catch (e) {
    console.log(`  FALHOU ${aluno.tag}: ${String(e).slice(0, 600)}`);
    await page.screenshot({ path: `qa/screenshots/77-airao-erro-${aluno.tag}.png` }).catch(() => {});
  }
}

await browser.close();
