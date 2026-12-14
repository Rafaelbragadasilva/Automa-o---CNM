/**
 * Aprovacao de uma rematrícula: conferir os 11 campos, validar os 4
 * documentos e aprovar. Depois confere o desfecho na listagem.
 *
 * GRAVA: aprova a rematrícula 2026-000033 (protocolo de teste QA AUTO).
 */
import { openAuthenticated, settle } from './session.mjs';

const BASE = 'https://cnm-borba.sasi.net';

const { browser, page } = await openAuthenticated();

await page.goto(`${BASE}/provider/educacao/rematriculas`, { waitUntil: 'domcontentloaded' });
await settle(page, 2000);

await page.locator('table tbody tr').filter({ hasText: 'QA AUTO' }).first().click();
await page.waitForTimeout(2000);

const dlg = page.locator('[role="dialog"]').last();

const aprovar = dlg.getByRole('button', { name: 'Aprovar rematrícula' }).first();
console.log('botao aprovar visivel:', await aprovar.count(), '| desabilitado:', await aprovar.isDisabled());

// os 11 campos ja vieram conferidos da matricula de origem? confere de novo
const pendentes = await dlg.evaluate(() =>
  Array.from(document.querySelectorAll('button[aria-label^="Conferir campo"]'))
    .filter((b) => b.getAttribute('aria-pressed') !== 'true')
    .map((b) => b.getAttribute('aria-label'))
);
console.log('campos pendentes:', JSON.stringify(pendentes));

for (let i = 0; i < 5; i++) {
  const p = await dlg.evaluate(() =>
    Array.from(document.querySelectorAll('button[aria-label^="Conferir campo"]'))
      .filter((b) => b.getAttribute('aria-pressed') !== 'true')
      .filter((b) => !b.disabled)
      .map((b) => b.getAttribute('aria-label'))
  );
  if (!p.length) break;
  for (const aria of p) {
    await dlg.locator(`button[aria-label="${aria}"]`).first().click();
    await page.waitForTimeout(250);
  }
  await page.waitForTimeout(500);
}

console.log('aprovavel apos campos?', !(await aprovar.isDisabled()));

// documentos
for (const nome of [
  'Certidão de nascimento',
  'Cartão de vacinação',
  'Documento de identificação do responsável',
  'Comprovante de residência',
]) {
  const aba = dlg.locator('button').filter({ hasText: nome }).last();
  if (!(await aba.count())) { console.log('aba ausente:', nome); continue; }
  await aba.click();
  await page.waitForTimeout(700);
  const validar = dlg.locator('button[aria-label="Validar documento"]');
  if (await validar.count()) {
    const b = validar.first();
    if (!(await b.isDisabled())) {
      await b.click();
      await page.waitForTimeout(900);
      console.log('documento validado:', nome);
    } else {
      console.log('validar desabilitado:', nome);
    }
  } else {
    console.log('sem botao validar em:', nome);
  }
}

console.log('aprovavel apos documentos?', !(await aprovar.isDisabled()));
console.log('rodape:', await dlg.innerText().then((t) => t.split('\n').slice(-4).join(' | ')));

await aprovar.click();
await page.waitForTimeout(1500);

const conf = page.locator('[role="dialog"]').last();
console.log('\n--- DIALOGO DE CONFIRMACAO ---');
console.log(await conf.innerText());

await conf.getByRole('button', { name: 'Aprovar rematrícula' }).click();
await page.waitForTimeout(3000);

console.log('\n--- TOASTS ---');
console.log(JSON.stringify(await page.locator('[role="status"], [role="alert"], [data-radix-toast-viewport]').allInnerTexts()));

await page.keyboard.press('Escape');
await page.waitForTimeout(1500);

const linha = page.locator('table tbody tr').filter({ hasText: 'QA AUTO' }).first();
console.log('\n--- LINHA APOS APROVACAO ---');
console.log((await linha.innerText()).replace(/\d{3}\.\d{3}\.\d{3}-\d{2}/g, 'CPF(omitido)'));

await page.screenshot({ path: 'qa/screenshots/47-remat-aprovada.png' });
await browser.close();
