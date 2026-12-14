/**
 * Depuracao: por que a busca de aluno dentro da aba "Alunos vinculados"
 * nao devolve resultado no tenant Novo Airão.
 *
 * Read-only (nada e vinculado).
 */
import { openAuthenticated, settle, login } from './session.mjs';

const BASE = process.env.SASI_URL.replace('/provider/login', '');
const RESP = 'QA AUTO Responsavel AIRVINC';
const ALUNO = 'QA AUTO Aluno AIR1';

const { browser, page } = await openAuthenticated();

await page.goto(`${BASE}/provider/educacao/responsaveis`, { waitUntil: 'domcontentloaded' });
await settle(page, 2000);
await page.getByPlaceholder('Buscar por nome ou CPF').fill(RESP);
await page.waitForTimeout(2500);
await page.locator('table tbody tr').first().locator('td').first().click();
await page.waitForTimeout(2000);

const ficha = page.locator('[role="dialog"]').filter({ hasText: 'Alunos vinculados' }).first();
await ficha.getByRole('tab', { name: 'Alunos vinculados' }).click();
await page.waitForTimeout(1200);

const busca = ficha.getByPlaceholder('Buscar aluno pelo nome').first();
console.log('campo de busca existe:', await busca.count());
await busca.fill(ALUNO);
await page.waitForTimeout(3000);

// o que apareceu na tela
const dump = await page.evaluate(() => {
  const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
  const dlg = Array.from(document.querySelectorAll('[role="dialog"]')).find((d) =>
    /Alunos vinculados/.test(t(d))
  );
  const scope = dlg ?? document.body;
  const candidatos = Array.from(
    scope.querySelectorAll('li, [role="option"], [role="listbox"] *, ul > *')
  )
    .filter((e) => t(e))
    .map((e) => ({
      tag: e.tagName.toLowerCase(),
      role: e.getAttribute('role'),
      texto: t(e).slice(0, 80),
    }));
  return {
    dialogoTexto: t(scope).slice(0, 700),
    candidatos: candidatos.slice(0, 20),
    temNome: /AIR1/.test(t(scope)),
  };
});
console.log('\n=== dump ===');
console.log(JSON.stringify(dump, null, 1));

await page.screenshot({ path: 'qa/screenshots/80-airao-debug-vinculo.png' });
await browser.close();
