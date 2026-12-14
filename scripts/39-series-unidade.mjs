/**
 * Series/turnos disponiveis na unidade QA (id 18) no assistente de matricula.
 *
 * Read-only: abre o assistente, escolhe a unidade e duma as opcoes.
 */
import { openAuthenticated, settle } from './session.mjs';

const BASE = 'https://cnm-borba.sasi.net';

const { browser, page } = await openAuthenticated();

await page.goto(`${BASE}/provider/educacao/matriculas`, { waitUntil: 'domcontentloaded' });
await settle(page, 2000);

await page.getByRole('button', { name: 'Nova solicitação' }).click();
const dlg = page.locator('[role="dialog"]').first();
await dlg.waitFor({ state: 'visible' });

// preenche o minimo das etapas 1 e 2 para chegar na etapa 4
await dlg.getByLabel(/^Nome completo/).fill('QA AUTO Probe Unidade QA');
await dlg.getByLabel(/^CPF do aluno/).fill('000.000.001-91');
await dlg.getByLabel(/^Nome do responsável/).fill('QA AUTO Probe Responsavel');
await dlg.getByLabel(/^Telefone/).fill('(92) 90000-0001');
await dlg.getByRole('button', { name: 'Continuar' }).click();
await dlg.getByLabel(/^Logradouro/).fill('Rua QA');
await dlg.getByLabel(/^Número/).fill('1');
await dlg.getByRole('button', { name: 'Continuar' }).click();
await page.waitForTimeout(700);
await dlg.getByRole('button', { name: 'Continuar' }).click();
await page.waitForTimeout(1200);

console.log('--- ETAPA 4 ---');
console.log(await dlg.innerText());

const unidade = dlg.locator('[role="combobox"]').first();
await unidade.click();
await page.waitForTimeout(800);
const unidades = await page.locator('[role="option"]').allInnerTexts();
console.log('\n--- UNIDADES ---');
console.log(JSON.stringify(unidades));

await page.locator('[role="option"]').filter({ hasText: 'QA TESTE Borba - Unidade 01' }).first().click();
await page.waitForTimeout(1200);

const serie = dlg.locator('[role="combobox"]').nth(1);
await serie.click();
await page.waitForTimeout(800);
console.log('\n--- SERIES/TURNOS para a unidade QA 01 ---');
console.log(JSON.stringify(await page.locator('[role="option"]').allInnerTexts()));

await page.screenshot({ path: 'qa/screenshots/39-etapa4-unidade-qa.png' });
await page.keyboard.press('Escape');
await dlg.getByRole('button', { name: 'Cancelar' }).click().catch(() => undefined);

await browser.close();
