/**
 * Verifica a regra de pedido em aberto: tenta uma transferencia para um
 * aluno que ja tem rematrícula aberta (AIR1) e captura a mensagem do
 * produto.
 *
 * A tentativa é recusada pelo produto — nada é gravado.
 */
import { openAuthenticated } from './session.mjs';
import { ALUNOS, UNIDADE_DESTINO } from './airao-dados.mjs';
import { BASE, ir, lerOpcoes } from './airao-ui.mjs';

const { browser, page } = await openAuthenticated();

const alvo = ALUNOS.find((a) => a.tag === 'AIR1');

await ir(page, 'transferencias', page.getByRole('button', { name: 'Nova transferência' }).first());
await page.getByRole('button', { name: 'Nova transferência' }).click();
const dlg = page.locator('[role="dialog"]').first();
await dlg.waitFor({ state: 'visible' });

await dlg.getByPlaceholder('Buscar por nome do aluno').fill(alvo.nome);
await page.waitForTimeout(2000);
await dlg.locator('li').filter({ hasText: alvo.nome }).first().locator('button').click();
await page.waitForTimeout(800);
await dlg.getByRole('button', { name: 'Continuar' }).click();
await page.waitForTimeout(1500);

const combos = dlg.locator('[role="combobox"]');
await combos.nth(0).click();
await page.locator('[role="option"]').first().waitFor({ state: 'visible' });
const unidades = await page.locator('[role="option"]').allInnerTexts();
console.log('unidades de destino:', JSON.stringify(unidades));
await page.locator('[role="option"]').first().click();
await page.waitForTimeout(900);

await combos.nth(1).click();
await page.locator('[role="option"]').first().waitFor({ state: 'visible' });
const turmas = await page.locator('[role="option"]').allInnerTexts();
console.log('turmas:', JSON.stringify(turmas));
await page.locator('[role="option"]').first().click();
await page.waitForTimeout(900);

await combos.nth(2).click();
await page.locator('[role="option"]').first().waitFor({ state: 'visible' });
await page.locator('[role="option"]').first().click();
await page.waitForTimeout(600);

await dlg.getByRole('button', { name: 'Continuar' }).click();
await page.waitForTimeout(1500);

console.log('\n--- etapa 3 ---');
console.log((await dlg.innerText()).slice(0, 600));

await dlg.getByRole('button', { name: /Confirmar transferência|Enviar transferência/ }).first().click();
await page.waitForTimeout(3000);

// toasts e alertas (fora e dentro do dialogo)
const mensagens = await page.evaluate(() => {
  const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
  const toast = Array.from(
    document.querySelectorAll('[role="status"],[role="alert"],[data-radix-toast-viewport]')
  ).map((e) => t(e)).filter(Boolean);
  const dentro = Array.from(document.querySelectorAll('[role="dialog"] [role="alert"]'))
    .map((e) => t(e)).filter(Boolean);
  return { toast, dentro };
});
console.log('\n--- mensagens ---');
console.log(JSON.stringify(mensagens, null, 1));
await page.screenshot({ path: 'qa/screenshots/84-airao-recusa.png' });

await browser.close();
