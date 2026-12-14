/**
 * Rematrícula ponta a ponta: localiza aluno, escolhe a turma de 2027,
 * confere a etapa de confirmação e envia.
 *
 * GRAVA: 1 rematrícula de um aluno "QA AUTO" já matriculado.
 */
import { openAuthenticated, settle } from './session.mjs';

const BASE = 'https://cnm-borba.sasi.net';

const { browser, page } = await openAuthenticated();

const reqs = [];
page.on('request', (r) => {
  if (r.url().includes('/rpc/') || r.url().includes('/rest/v1/edu_solicitacoes')) {
    let body = '';
    try { body = JSON.stringify(r.postData()).slice(0, 600); } catch {}
    reqs.push({ method: r.method(), url: r.url().slice(0, 220), body });
  }
});

await page.goto(`${BASE}/provider/educacao/rematriculas`, { waitUntil: 'domcontentloaded' });
await settle(page, 2000);

await page.getByRole('button', { name: 'Nova rematrícula' }).first().click();
const dlg = page.locator('[role="dialog"]').first();
await dlg.waitFor({ state: 'visible' });

// ---- Etapa 1: localizar aluno ----
await dlg.getByPlaceholder('Buscar por nome do aluno').fill('QA AUTO Aluno APPROVE');
await page.waitForTimeout(2000);

await dlg.locator('li').filter({ hasText: 'QA AUTO' }).first().locator('button').click();
await page.waitForTimeout(1200);

console.log('--- ETAPA 1 (cartao do aluno) ---');
console.log(await dlg.innerText());

await dlg.getByRole('button', { name: 'Continuar' }).click();
await page.waitForTimeout(1500);

// ---- Etapa 2: ano letivo ----
console.log('\n--- ETAPA 2 ---');
console.log(await dlg.innerText());

const turma = dlg.locator('[role="combobox"]').first();
await turma.click();
await page.waitForTimeout(800);
const opcoes = await page.locator('[role="option"]').allInnerTexts();
console.log('\n--- OPCOES DE TURMA ---');
console.log(JSON.stringify(opcoes));

await page.locator('[role="option"]').first().click();
await page.waitForTimeout(700);

await dlg.getByRole('button', { name: 'Continuar' }).click();
await page.waitForTimeout(1500);

// ---- Etapa 3: confirmacao ----
console.log('\n--- ETAPA 3 ---');
console.log(await dlg.innerText());
await page.screenshot({ path: 'qa/screenshots/41-remat-etapa3.png' });

console.log('\n--- BOTOES DA ETAPA 3 ---');
console.log(JSON.stringify(await dlg.evaluate((r) =>
  Array.from(r.querySelectorAll('button')).map((b) => ({
    text: (b.innerText || b.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 40),
    disabled: b.disabled,
  }))
), null, 1));

// ---- Enviar ----
const enviar = dlg.locator('button').filter({ hasText: /Enviar|Confirmar|Registrar/ }).last();
console.log('\nbotao de envio:', await enviar.innerText());
await enviar.click();
await page.waitForTimeout(3500);

console.log('\n--- TOASTS ---');
console.log(JSON.stringify(await page.locator('[role="status"], [role="alert"], [data-radix-toast-viewport]').allInnerTexts()));

console.log('\n--- TEXTO APOS ENVIO ---');
const pos = (await page.locator('body').innerText()).replace(/\n{2,}/g, '\n');
console.log(pos.slice(pos.indexOf('Rematrículas'), pos.indexOf('Rematrículas') + 900));
await page.screenshot({ path: 'qa/screenshots/41-remat-pos-envio.png' });

console.log('\n--- REQUISICOES ---');
console.log(JSON.stringify(reqs.filter((r) => r.method === 'POST'), null, 1));

await browser.close();
