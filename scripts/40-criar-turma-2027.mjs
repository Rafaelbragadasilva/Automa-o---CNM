/**
 * Cria a turma de 2027 na EMEF Rio Madeira (pre-requisito da rematrícula) e
 * percorre o assistente de rematrícula até a submissão.
 *
 * GRAVA: 1 turma (3º ano, Matutino, 2027) + 1 rematrícula de um aluno QA AUTO.
 */
import { openAuthenticated, settle } from './session.mjs';

const BASE = 'https://cnm-borba.sasi.net';

const { browser, page } = await openAuthenticated();

// ---------- 1. Turma de 2027 ----------
await page.goto(`${BASE}/provider/educacao/unidades`, { waitUntil: 'domcontentloaded' });
await settle(page, 2000);

await page.getByText('EMEF Rio Madeira', { exact: true }).first().click();
await page.waitForTimeout(1500);
await page.locator('button, [role="tab"]').filter({ hasText: 'Turmas e vagas' }).first().click();
await page.waitForTimeout(2000);

const texto = (await page.locator('body').innerText()).replace(/\n{2,}/g, '\n');
console.log('--- TURMAS ANTES ---');
console.log(texto.slice(texto.indexOf('Turmas e vagas'), texto.indexOf('Turmas e vagas') + 900));

await page.getByRole('button', { name: 'Nova turma' }).click();
const dlg = page.locator('[role="dialog"]').last();
await dlg.waitFor({ state: 'visible' });

await dlg.getByLabel('Ano letivo *').fill('2027');

const serie = dlg.locator('[role="combobox"]').nth(1);
await serie.click();
await page.waitForTimeout(700);
console.log('\n--- OPCOES DE SERIE ---');
console.log(JSON.stringify(await page.locator('[role="option"]').allInnerTexts()));
await page.locator('[role="option"]').filter({ hasText: '3º ano' }).first().click();
await page.waitForTimeout(400);

await dlg.getByLabel('Capacidade *').fill('25');
await dlg.getByLabel('Vagas de professores').fill('0').catch(() => undefined);

console.log('\n--- FORMULARIO ---');
console.log(await dlg.innerText());

await dlg.getByRole('button', { name: 'Salvar' }).click();
await page.waitForTimeout(3000);

const depois = (await page.locator('body').innerText()).replace(/\n{2,}/g, '\n');
console.log('\n--- TURMAS DEPOIS ---');
console.log(depois.slice(depois.indexOf('Turmas e vagas'), depois.indexOf('Turmas e vagas') + 1200));
await page.screenshot({ path: 'qa/screenshots/40-turma-2027-criada.png' });

await browser.close();
