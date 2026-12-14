/**
 * Dialogos de decisao de uma rematrícula: "Rejeitar" (devolver solicitacao)
 * e "Aprovar rematrícula".
 *
 * GRAVA: 1 rematrícula (rejeitada) de um aluno QA AUTO.
 */
import { openAuthenticated, settle } from './session.mjs';

const BASE = 'https://cnm-borba.sasi.net';

const { browser, page } = await openAuthenticated();

await page.goto(`${BASE}/provider/educacao/rematriculas`, { waitUntil: 'domcontentloaded' });
await settle(page, 2000);

await page.getByRole('button', { name: 'Nova rematrícula' }).first().click();
const dlg = page.locator('[role="dialog"]').first();
await dlg.waitFor({ state: 'visible' });

await dlg.getByPlaceholder('Buscar por nome do aluno').fill('QA AUTO Aluno APPROVE');
await page.waitForTimeout(2000);

// segundo aluno da lista (o primeiro ja tem pedido em aberto)
await dlg.locator('li').filter({ hasText: 'QA AUTO' }).nth(1).locator('button').click();
await page.waitForTimeout(1200);
console.log('--- ALUNO ESCOLHIDO ---');
console.log(await dlg.innerText());

await dlg.getByRole('button', { name: 'Continuar' }).click();
await page.waitForTimeout(1500);

const turma = dlg.locator('[role="combobox"]').first();
await turma.click();
await page.waitForTimeout(800);
console.log('\n--- TURMAS 2027 DISPONIVEIS ---');
console.log(JSON.stringify(await page.locator('[role="option"]').allInnerTexts()));
await page.locator('[role="option"]').first().click();
await page.waitForTimeout(600);

await dlg.getByRole('button', { name: 'Continuar' }).click();
await page.waitForTimeout(1500);

const enviar = dlg.locator('button').filter({ hasText: /Confirmar rematrícula/ }).last();
await enviar.click();
await page.waitForTimeout(3000);

console.log('\n--- TOASTS ---');
console.log(JSON.stringify(await page.locator('[role="status"], [role="alert"], [data-radix-toast-viewport]').allInnerTexts()));

// abre o protocolo criado
await page.locator('table tbody tr').filter({ hasText: 'QA AUTO' }).first().click();
await page.waitForTimeout(2000);

const det = page.locator('[role="dialog"]').last();

// dialogo de rejeicao
await det.getByRole('button', { name: 'Rejeitar', exact: true }).first().click();
await page.waitForTimeout(1500);

const conf = page.locator('[role="dialog"]').last();
console.log('\n--- DIALOGO DE REJEICAO ---');
console.log(await conf.innerText());

console.log('\n--- OPCOES DO DIALOGO ---');
console.log(JSON.stringify(await conf.evaluate((r) =>
  Array.from(r.querySelectorAll('button, [role="radio"], label')).map((b) => ({
    tag: b.tagName,
    text: (b.innerText || b.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 50),
    role: b.getAttribute('role'),
  }))
), null, 1));

await page.screenshot({ path: 'qa/screenshots/49-dialogo-rejeitar-remat.png' });

// escolhe o desfecho de rejeitar e preenche o motivo
await conf.getByText(/^Rejeitar solicita/i).first().click();
await page.waitForTimeout(800);
const campo = conf.locator('textarea');
if (await campo.count()) {
  await campo.fill('Rejeição automatizada QA AUTO.');
  await conf.locator('button').filter({ hasText: /^Confirmar/ }).last().click();
  await page.waitForTimeout(2500);
  console.log('\n--- TOAST APOS REJEITAR ---');
  console.log(JSON.stringify(await page.locator('[role="status"], [role="alert"], [data-radix-toast-viewport]').allInnerTexts()));
}

await page.keyboard.press('Escape');
await page.waitForTimeout(1200);
const linha = page.locator('table tbody tr').filter({ hasText: 'QA AUTO' }).first();
console.log('\n--- LINHA APOS REJEICAO ---');
console.log((await linha.innerText()).replace(/\d{3}\.\d{3}\.\d{3}-\d{2}/g, 'CPF(omitido)'));

await browser.close();
