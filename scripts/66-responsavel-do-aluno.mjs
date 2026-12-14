/**
 * Confere o responsavel criado pelo assistente de Alunos: a ficha existe, o
 * aluno esta vinculado e o responsavel ficou como principal?
 *
 * Read-only.
 */
import { openAuthenticated, settle, login } from './session.mjs';

const BASE = 'https://cnm-borba.sasi.net';
const RESP = process.env.RESP_QA || '';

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

await ir(page, 'responsaveis');
await page.getByPlaceholder('Buscar por nome ou CPF').fill(RESP);
await page.waitForTimeout(2500);

const linhas = await page.evaluate(() => {
  const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
  return Array.from(document.querySelectorAll('table tbody tr')).map((tr) => t(tr));
});
console.log('--- listagem ---');
console.log(JSON.stringify(linhas, null, 1));

if (!linhas.length) {
  console.log('!! responsavel nao encontrado');
} else {
  await page.locator('table tbody tr').first().locator('td').first().click();
  await page.waitForTimeout(2200);
  const ficha = page.locator('[role="dialog"]').last();

  const dados = await ficha.evaluate((el) => {
    const t = (x) => (x.innerText || x.textContent || '').trim().replace(/\s+/g, ' ');
    return t(el).slice(0, 700);
  });
  console.log('\n--- aba Dados ---');
  console.log(dados);

  await ficha.getByRole('tab', { name: /Alunos vinculados/i }).click();
  await page.waitForTimeout(1200);
  const vinculados = await ficha.evaluate((el) => {
    const t = (x) => (x.innerText || x.textContent || '').trim().replace(/\s+/g, ' ');
    return {
      texto: t(el).slice(0, 700),
      switches: Array.from(el.querySelectorAll('[role="switch"],[role="checkbox"],input[type="checkbox"]')).map(
        (s) => ({
          role: s.getAttribute('role'),
          checked: s.getAttribute('aria-checked') ?? s.getAttribute('data-state'),
          rotulo: (s.getAttribute('aria-label') || '').slice(0, 40),
        })
      ),
      botoes: Array.from(el.querySelectorAll('button')).map((b) => t(b).slice(0, 30)).filter(Boolean),
    };
  });
  console.log('\n--- aba Alunos vinculados ---');
  console.log(JSON.stringify(vinculados, null, 1));
  await page.screenshot({ path: 'qa/screenshots/66-responsavel-do-aluno.png' });
}

await browser.close();
