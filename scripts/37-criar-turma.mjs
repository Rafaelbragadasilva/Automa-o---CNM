/**
 * Cria a turma de 2027 que a rematrícula exige (pré-requisito) e inspeciona
 * as opcoes do formulario.
 *
 * GRAVA: uma turma nova em EMEF Rio Madeira (3º ano, Matutino, 2027).
 */
import { openAuthenticated, settle } from './session.mjs';

const BASE = 'https://cnm-borba.sasi.net';

const { browser, page } = await openAuthenticated();

await page.goto(`${BASE}/provider/educacao/unidades`, { waitUntil: 'domcontentloaded' });
await settle(page, 2000);

await page.getByText('EMEF Rio Madeira', { exact: true }).first().click();
await page.waitForTimeout(1500);

await page.locator('button, [role="tab"]').filter({ hasText: 'Turmas e vagas' }).first().click();
await page.waitForTimeout(2000);

const anoLetivo = page.locator('select, [role="combobox"], button').filter({ hasText: /^\d{4}$/ }).first();
console.log('controle de ano letivo encontrado:', await anoLetivo.count());

// "Nova turma"
await page.getByRole('button', { name: 'Nova turma' }).click();
await page.waitForTimeout(1200);

const dlg = page.locator('[role="dialog"]').last();
await dlg.waitFor({ state: 'visible' });

console.log('--- OPCOES DE SERIE ---');
const serie = dlg.locator('[role="combobox"]').nth(1);
await serie.click();
await page.waitForTimeout(700);
console.log(JSON.stringify(await page.locator('[role="option"]').allInnerTexts()));
await page.keyboard.press('Escape');
await page.waitForTimeout(400);

console.log('--- OPCOES DE TURNO ---');
const turno = dlg.locator('[role="combobox"]').nth(0);
await turno.click();
await page.waitForTimeout(700);
console.log(JSON.stringify(await page.locator('[role="option"]').allInnerTexts()));
await page.keyboard.press('Escape');
await page.waitForTimeout(400);

// preenche
await dlg.getByLabel('Ano letivo *').fill('2027');
await serie.click();
await page.waitForTimeout(700);
await page.locator('[role="option"]').filter({ hasText: '3º ano' }).first().click();
await page.waitForTimeout(400);
await dlg.getByLabel('Capacidade *').fill('25');

console.log('\n--- FORMULARIO PREENCHIDO ---');
console.log(await dlg.innerText());

await page.screenshot({ path: 'qa/screenshots/37-nova-turma-preenchida.png' });

await dlg.getByRole('button', { name: 'Salvar' }).click();
await page.waitForTimeout(3000);

console.log('\n--- APOS SALVAR ---');
console.log((await page.locator('body').innerText()).replace(/\n{2,}/g, '\n').slice(-1800));
await page.screenshot({ path: 'qa/screenshots/37-turma-criada.png' });

await browser.close();
