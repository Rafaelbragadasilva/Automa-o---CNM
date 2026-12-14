/**
 * Opcoes de serie/turno do assistente de matricula na EMEF Rio Madeira e a
 * forma como o produto escreve as vagas livres.
 *
 * Read-only: nao chega a enviar a solicitacao.
 */
import { openAuthenticated, settle } from './session.mjs';

const BASE = 'https://cnm-borba.sasi.net';

const { browser, page } = await openAuthenticated();

await page.goto(`${BASE}/provider/educacao/matriculas`, { waitUntil: 'domcontentloaded' });
await settle(page, 2000);

await page.getByRole('button', { name: 'Nova solicitação' }).click();
const dlg = page.locator('[role="dialog"]').first();
await dlg.waitFor({ state: 'visible' });

await dlg.getByLabel(/^Nome completo/).fill('QA AUTO Probe Vagas');
await dlg.getByLabel(/^CPF do aluno/).fill('000.000.001-91');
await dlg.getByLabel(/^Nome do responsável/).fill('QA AUTO Probe');
await dlg.getByLabel(/^Telefone/).fill('(92) 90000-0002');
await dlg.getByRole('button', { name: 'Continuar' }).click();
await dlg.getByLabel(/^Logradouro/).fill('Rua QA');
await dlg.getByLabel(/^Número/).fill('1');
await dlg.getByRole('button', { name: 'Continuar' }).click();
await page.waitForTimeout(600);
await dlg.getByRole('button', { name: 'Continuar' }).click();
await page.waitForTimeout(1200);

const unidade = dlg.locator('[role="combobox"]').first();
await unidade.click();
await page.waitForTimeout(700);
await page.locator('[role="option"]').filter({ hasText: 'EMEF Rio Madeira' }).first().click();
await page.waitForTimeout(1500);

const serie = dlg.locator('[role="combobox"]').nth(1);
await serie.click();
await page.waitForTimeout(900);
console.log('--- SERIES/TURNOS EMEF ---');
console.log(JSON.stringify(await page.locator('[role="option"]').allInnerTexts(), null, 1));

await page.screenshot({ path: 'qa/screenshots/48-series-emef.png' });
await page.keyboard.press('Escape');
await dlg.getByRole('button', { name: 'Cancelar' }).click().catch(() => undefined);

await browser.close();
