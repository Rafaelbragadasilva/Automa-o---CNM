/**
 * Regra de pedido unico: o que aparece quando o aluno ja tem um pedido em
 * aberto, no mesmo tipo e em tipo diferente.
 *
 * GRAVA: 1 rematrícula QA AUTO (e um segundo pedido recusado).
 */
import { openAuthenticated, settle } from './session.mjs';

const BASE = 'https://cnm-borba.sasi.net';

const { browser, page } = await openAuthenticated();

const alerta = async (rotulo) => {
  const a = await page
    .locator('[role="alert"], [role="status"]')
    .allInnerTexts();
  const visiveis = a.filter((t) => t.trim().length);
  console.log(`[${rotulo}] alertas/status:`, JSON.stringify(visiveis));
};

async function wizard(rota, botao, nome) {
  await page.goto(`${BASE}/provider/educacao/${rota}`, { waitUntil: 'domcontentloaded' });
  await settle(page, 1500);

  await page.getByRole('button', { name: botao }).first().click();
  const dlg = page.locator('[role="dialog"]').first();
  await dlg.waitFor({ state: 'visible' });

  await dlg.getByPlaceholder('Buscar por nome do aluno').fill(nome);
  await page.waitForTimeout(2000);
  await dlg.locator('li').filter({ hasText: nome }).first().locator('button').click();
  await page.waitForTimeout(1200);

  console.log('  cartao:', (await dlg.innerText()).split('\n').slice(-8).join(' | '));
  await alerta('etapa 1');

  await dlg.getByRole('button', { name: 'Continuar' }).click();
  await page.waitForTimeout(1500);
  await alerta('etapa 2');

  return dlg;
}

async function avancarRematricula(dlg) {
  const turma = dlg.locator('[role="combobox"]').first();
  await turma.click();
  await page.locator('[role="option"]').first().waitFor({ state: 'visible' });
  await page.locator('[role="option"]').first().click();
  await page.waitForTimeout(500);
  await dlg.getByRole('button', { name: 'Continuar' }).click();
  await page.waitForTimeout(1500);
  await alerta('etapa 3');
}

const NOME = 'QA AUTO Aluno CREATE';

// ---- 1o pedido: rematrícula ----
console.log('\n########## 1o pedido (rematrícula) ##########');
const dlg1 = await wizard('rematriculas', 'Nova rematrícula', NOME);
await avancarRematricula(dlg1);
await dlg1.getByRole('button', { name: 'Confirmar rematrícula' }).click();
await page.waitForTimeout(3000);
await alerta('apos 1o envio');

// ---- 2o pedido: mesma rematrícula ----
console.log('\n########## 2o pedido (mesma rematrícula) ##########');
const dlg2 = await wizard('rematriculas', 'Nova rematrícula', NOME);
await avancarRematricula(dlg2);
console.log('  texto do dialogo:', (await dlg2.innerText()).replace(/\s+/g, ' ').slice(0, 400));
await dlg2.getByRole('button', { name: 'Confirmar rematrícula' }).click();
await page.waitForTimeout(3000);
await alerta('apos 2o envio');
await page.screenshot({ path: 'qa/screenshots/53-pedido-unico.png' });

// ---- 3o pedido: transferência com rematrícula em aberto ----
console.log('\n########## 3o pedido (transferência, com rematrícula aberta) ##########');
const dlg3 = await wizard('transferencias', 'Nova transferência', NOME);
await alerta('etapa 1 transf');
console.log('  texto do dialogo:', (await dlg3.innerText()).replace(/\s+/g, ' ').slice(0, 500));
await page.screenshot({ path: 'qa/screenshots/53-transf-com-remat-aberta.png' });

await browser.close();
