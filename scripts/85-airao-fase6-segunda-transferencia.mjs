/**
 * FASE 6 — segunda transferencia.
 *
 * O produto recusa uma transferencia para quem ja tem pedido em aberto
 * (a rematrícula 2026-000010 do AIR1), entao a 2ª transferencia precisa de
 * outro aluno matriculado. A matricula de teste que ja existia no tenant
 * (2026-000004, "Aluno Teste um", em analise na Escola da silva de teste) e
 * aprovada para matricular esse aluno, que e transferido para a unidade nova.
 *
 * GRAVA: 1 aprovacao de matrícula pre-existente + 1 transferencia.
 */
import { openAuthenticated } from './session.mjs';
import { UNIDADE } from './airao-dados.mjs';
import { aprovarMatricula, criarTransferencia } from './airao-ui.mjs';

const ALUNO_TESTE = 'Aluno Teste um';

const { browser, page } = await openAuthenticated();

console.log('=== FASE 6: segunda transferencia ===');

console.log('\n--- aprovar a matricula de teste pre-existente ---');
await aprovarMatricula(page, ALUNO_TESTE);

console.log('\n--- transferencia do aluno de teste para a unidade nova ---');
await criarTransferencia(page, ALUNO_TESTE, UNIDADE.nome);

await browser.close();
