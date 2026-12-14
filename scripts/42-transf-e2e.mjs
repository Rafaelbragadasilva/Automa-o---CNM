/**
 * Transferência ponta a ponta: localiza aluno, escolhe unidade e turma de
 * destino, motivo e observação, e envia.
 *
 * GRAVA: 1 transferência de um aluno "QA AUTO" já matriculado.
 */
import { openAuthenticated, settle } from './session.mjs';

const BASE = 'https://cnm-borba.sasi.net';

const { browser, page } = await openAuthenticated();

const reqs = [];
page.on('request', (r) => {
  if (r.url().includes('/rpc/')) {
    let body = '';
    try { body = JSON.stringify(r.postData()).slice(0, 600); } catch {}
    reqs.push({ method: r.method(), url: r.url().slice(0, 160), body });
  }
});

await page.goto(`${BASE}/provider/educacao/transferencias`, { waitUntil: 'domcontentloaded' });
await settle(page, 2000);

await page.getByRole('button', { name: 'Nova transferência' }).first().click();
const dlg = page.locator('[role="dialog"]').first();
await dlg.waitFor({ state: 'visible' });

await dlg.getByPlaceholder('Buscar por nome do aluno').fill('QA AUTO Aluno APPROVE');
await page.waitForTimeout(2000);
await dlg.locator('li').filter({ hasText: 'QA AUTO' }).first().locator('button').click();
await page.waitForTimeout(1200);

console.log('--- ETAPA 1 ---');
console.log(await dlg.innerText());

await dlg.getByRole('button', { name: 'Continuar' }).click();
await page.waitForTimeout(1500);

console.log('\n--- ETAPA 2 ---');
console.log(await dlg.innerText());

// unidades de destino
const combos = dlg.locator('[role="combobox"]');
console.log('\ncomboboxes na etapa 2:', await combos.count());

await combos.nth(0).click();
await page.waitForTimeout(800);
console.log('\n--- OPCOES UNIDADE DESTINO ---');
console.log(JSON.stringify(await page.locator('[role="option"]').allInnerTexts()));
await page.locator('[role="option"]').first().click();
await page.waitForTimeout(1500);

// turmas da unidade de destino
console.log('\n--- ETAPA 2 APOS DESTINO ---');
console.log(await dlg.innerText());

const combos2 = dlg.locator('[role="combobox"]');
const turmaCb = combos2.nth(1);
console.log('turma desabilitada?', await turmaCb.getAttribute('aria-disabled'));
await turmaCb.click();
await page.waitForTimeout(900);
console.log('\n--- OPCOES TURMA DESTINO ---');
console.log(JSON.stringify(await page.locator('[role="option"]').allInnerTexts()));
await page.locator('[role="option"]').first().click();
await page.waitForTimeout(600);

// motivo
const motivo = dlg.locator('[role="combobox"]').nth(2);
await motivo.click();
await page.waitForTimeout(800);
console.log('\n--- OPCOES MOTIVO ---');
const motivos = await page.locator('[role="option"]').allInnerTexts();
console.log(JSON.stringify(motivos));
await page.locator('[role="option"]').first().click();
await page.waitForTimeout(600);

await dlg.getByLabel('Observação').fill('QA AUTO — transferência automatizada.');
await page.screenshot({ path: 'qa/screenshots/42-transf-etapa2.png' });

await dlg.getByRole('button', { name: 'Continuar' }).click();
await page.waitForTimeout(1500);

console.log('\n--- ETAPA 3 ---');
console.log(await dlg.innerText());
await page.screenshot({ path: 'qa/screenshots/42-transf-etapa3.png' });

const enviar = dlg.locator('button').filter({ hasText: /Confirmar|Enviar|Registrar/ }).last();
console.log('\nbotao de envio:', await enviar.innerText());
await enviar.click();
await page.waitForTimeout(3500);

console.log('\n--- TOASTS ---');
console.log(JSON.stringify(await page.locator('[role="status"], [role="alert"], [data-radix-toast-viewport]').allInnerTexts()));

const pos = (await page.locator('body').innerText()).replace(/\n{2,}/g, '\n');
console.log('\n--- LISTA APOS ENVIO ---');
console.log(pos.slice(pos.indexOf('Transferências'), pos.indexOf('Transferências') + 900));
await page.screenshot({ path: 'qa/screenshots/42-transf-pos-envio.png' });

console.log('\n--- REQUISICOES ---');
console.log(JSON.stringify(reqs, null, 1));

await browser.close();
