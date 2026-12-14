/**
 * Depuracao do assistente de transferencia no tenant Novo Airão: o que
 * existe em cada etapa e qual o botao de confirmacao.
 *
 * Read-only: o pedido nao e enviado.
 */
import { openAuthenticated, settle, login } from './session.mjs';

const BASE = process.env.SASI_URL.replace('/provider/login', '');
const ALUNO = 'QA AUTO Aluno AIR3';

const { browser, page } = await openAuthenticated();

async function dump(rotulo) {
  const d = await page.evaluate(() => {
    const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
    return Array.from(document.querySelectorAll('[role="dialog"]')).map((el) => ({
      botoes: Array.from(el.querySelectorAll('button')).map((b) => t(b).slice(0, 30)).filter(Boolean),
      texto: t(el).slice(0, 700),
    }));
  });
  console.log(`\n=== ${rotulo} ===`);
  console.log(JSON.stringify(d, null, 1));
}

for (let i = 1; i <= 3; i++) {
  await page.goto(`${BASE}/provider/educacao/transferencias`, { waitUntil: 'domcontentloaded' });
  await settle(page, 2000);
  if (page.url().includes('/login')) {
    await login(page);
    continue;
  }
  break;
}

await page.getByRole('button', { name: 'Nova transferência' }).click();
const dlg = page.locator('[role="dialog"]').first();
await dlg.waitFor({ state: 'visible' });
await dump('etapa 1');

// localiza o aluno
await dlg.getByPlaceholder('Buscar por nome do aluno').fill(ALUNO);
await page.waitForTimeout(2000);
const opcao = page.locator('[role="option"], li').filter({ hasText: ALUNO }).first();
console.log('\nresultado da busca:', await opcao.count());
await opcao.click();
await page.waitForTimeout(900);
await dump('etapa 1 - aluno selecionado');

const continuar = dlg.getByRole('button', { name: 'Continuar' });
console.log('\nbotoes Continuar:', await continuar.count());
await continuar.first().click();
await page.waitForTimeout(2000);
await dump('etapa 2');

// destino
const combos = dlg.locator('[role="combobox"]');
console.log('combos etapa 2:', await combos.count());

// 0: unidade de destino
await combos.nth(0).click();
await page.locator('[role="option"]').first().waitFor({ state: 'visible' });
console.log('  unidades:', JSON.stringify(await page.locator('[role="option"]').allInnerTexts()));
await page.locator('[role="option"]').first().click();
await page.waitForTimeout(900);

// 1: turma na unidade de destino
await combos.nth(1).click();
await page.locator('[role="option"]').first().waitFor({ state: 'visible' });
console.log('  turmas:', JSON.stringify(await page.locator('[role="option"]').allInnerTexts()));
await page.locator('[role="option"]').first().click();
await page.waitForTimeout(900);

// 2: motivo
await combos.nth(2).click();
await page.locator('[role="option"]').first().waitFor({ state: 'visible' });
console.log('  motivos:', JSON.stringify(await page.locator('[role="option"]').allInnerTexts()));
await page.locator('[role="option"]').first().click();
await page.waitForTimeout(900);

// observacao, se houver
const obs = dlg.locator('textarea');
if (await obs.count()) {
  await obs.first().fill('Transferencia de teste QA AUTO no tenant Novo Airao.');
}

await dump('etapa 2 completa');
await dlg.getByRole('button', { name: 'Continuar' }).click();
await page.waitForTimeout(2000);
await dump('etapa 3 - confirmacao');

await browser.close();
