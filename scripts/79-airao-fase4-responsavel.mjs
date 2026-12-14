/**
 * FASE 4 — cria o responsavel novo e vincula dois alunos a ele
 * (como responsavel principal).
 *
 * GRAVA: 1 responsavel QA AUTO + 2 vinculos (com marcacao de principal).
 */
import { openAuthenticated } from './session.mjs';
import { ALUNOS, RESPONSAVEL_VINCULO } from './airao-dados.mjs';
import { criarResponsavel, vincularAluno } from './airao-ui.mjs';

const { browser, page } = await openAuthenticated();

console.log('=== FASE 4: responsavel novo com dois alunos ===');

// idempotente: se o responsavel ja existe (execucao anterior), nao recria
await page.goto(`${process.env.SASI_URL.replace('/provider/login', '')}/provider/educacao/responsaveis`, {
  waitUntil: 'domcontentloaded',
});
await page.waitForTimeout(2500);
await page.getByPlaceholder('Buscar por nome ou CPF').fill(RESPONSAVEL_VINCULO.nome);
await page.waitForTimeout(2200);

const jaExiste = await page.locator('table tbody tr').filter({ hasText: RESPONSAVEL_VINCULO.nome }).count();
if (jaExiste) {
  console.log('  responsavel ja existe: reaproveitando');
} else {
  await criarResponsavel(page, RESPONSAVEL_VINCULO);
}

for (const aluno of ALUNOS.slice(0, 2)) {
  console.log(`\n--- vincular ${aluno.tag} ---`);
  try {
    await vincularAluno(page, RESPONSAVEL_VINCULO.nome, aluno.nome, 'Mãe');
  } catch (e) {
    console.log(`  FALHOU vincular ${aluno.tag}: ${String(e).slice(0, 700)}`);
    await page.screenshot({ path: `qa/screenshots/79-airao-erro-vincular-${aluno.tag}.png` }).catch(() => {});
  }
}

// conferindo a listagem
await page.goto(`${process.env.SASI_URL.replace('/provider/login', '')}/provider/educacao/responsaveis`, {
  waitUntil: 'domcontentloaded',
});
await page.waitForTimeout(2500);
await page.getByPlaceholder('Buscar por nome ou CPF').fill(RESPONSAVEL_VINCULO.nome);
await page.waitForTimeout(2500);

const linha = await page.evaluate(() => {
  const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
  const tr = Array.from(document.querySelectorAll('table tbody tr')).find((r) =>
    /QA AUTO/.test(t(r))
  );
  return tr ? Array.from(tr.querySelectorAll('td')).map((td) => t(td)) : null;
});
console.log('\n=== listagem do responsavel ===');
console.log(JSON.stringify(linha, null, 1));
await page.screenshot({ path: 'qa/screenshots/79-airao-responsavel.png' });

await browser.close();
