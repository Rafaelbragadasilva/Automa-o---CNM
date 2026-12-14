/**
 * Sequencia do vinculo, passo a passo: estado inicial, desvinculo e
 * vinculo, com dumps do painel e de todos os dialogos abertos.
 *
 * GRAVA: possivelmente 1 vinculo.
 */
import { openAuthenticated, settle, login } from './session.mjs';

const BASE = 'https://cnm-borba.sasi.net';
const RESP = process.env.RESP_QA || '';
const ALUNO = process.env.ALUNO_QA || '';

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

/** Estado de todos os dialogos abertos. */
async function dumpDialogos(page, rotulo) {
  const d = await page.evaluate(() => {
    const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
    return Array.from(document.querySelectorAll('[role="dialog"]')).map((el) => ({
      botoes: Array.from(el.querySelectorAll('button')).map((b) => ({
        texto: t(b).slice(0, 30),
        disabled: b.disabled,
      })),
      texto: t(el).slice(0, 500),
    }));
  });
  console.log(`\n=== ${rotulo} ===`);
  console.log(JSON.stringify(d, null, 1));
}

async function toasts(page) {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll('[role="status"],[role="alert"],[data-radix-toast-viewport]'))
      .map((e) => (e.innerText || '').trim())
      .filter(Boolean)
  );
}

console.log(`RESP: ${RESP} | ALUNO: ${ALUNO}`);

await ir(page, 'responsaveis');
await page.getByPlaceholder('Buscar por nome ou CPF').fill(RESP);
await page.waitForTimeout(2500);
await page.locator('table tbody tr').first().locator('td').first().click();
await page.waitForTimeout(2000);

const ficha = page.locator('[role="dialog"]').last();
await ficha.getByRole('tab', { name: /Alunos vinculados/i }).click();
await page.waitForTimeout(1200);
await dumpDialogos(page, '1. estado inicial');

// ---------- desvincula, se houver ----------
const desvincular = ficha.getByRole('button', { name: 'Desvincular' }).first();
if ((await desvincular.count()) > 0) {
  console.log('\n>>> existe vinculo; desvinculando');
  await desvincular.click();
  await page.waitForTimeout(1200);
  await dumpDialogos(page, '2. confirmacao de desvinculo');
  const confirmar = page.getByRole('button', { name: 'Desvincular', exact: true }).last();
  await confirmar.click();
  await page.waitForTimeout(2000);
  console.log('toasts:', JSON.stringify(await toasts(page)));
  await dumpDialogos(page, '3. apos desvinculo');
}

// ---------- vincula ----------
await ficha.getByPlaceholder('Buscar aluno pelo nome').first().fill(ALUNO);
await page.waitForTimeout(2500);
const opcao = page.locator('[role="option"], li').filter({ hasText: ALUNO }).first();
console.log('\nresultado da busca:', await opcao.count());
if (await opcao.count()) {
  await opcao.click();
  await page.waitForTimeout(1500);
}
await dumpDialogos(page, '4. apos selecionar o aluno (antes de vincular)');

const vincular = ficha.getByRole('button', { name: 'Vincular' }).first();
console.log('vincular habilitado:', await vincular.isEnabled());
await vincular.click();
await page.waitForTimeout(1500);
await dumpDialogos(page, '5. apos clicar Vincular');
console.log('toasts:', JSON.stringify(await toasts(page)));

await browser.close();
