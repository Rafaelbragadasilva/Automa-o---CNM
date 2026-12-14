/**
 * Aprovacao de rematrícula: os dois gates (11 campos + 4 documentos), o
 * diálogo de confirmação e o desfecho na listagem.
 *
 * GRAVA: aprova a rematrícula QA AUTO em aberto.
 */
import { openAuthenticated, settle } from './session.mjs';

const BASE = 'https://cnm-borba.sasi.net';

const { browser, page } = await openAuthenticated();

await page.goto(`${BASE}/provider/educacao/rematriculas`, { waitUntil: 'domcontentloaded' });
await settle(page, 2000);

await page.locator('table tbody tr').filter({ hasText: '2026-000033' }).first().click();
await page.waitForTimeout(2000);

// o painel de detalhe e o visualizador de documento sao dialogos diferentes:
// o detalhe e identificado pelo conteudo, o visualizador e o ultimo da pilha
const det = page.locator('[role="dialog"]').filter({ hasText: 'Dados e conferência' }).first();

// ---- gate 1: 11 campos ----
for (let i = 0; i < 5; i++) {
  const p = await det.evaluate(() =>
    Array.from(document.querySelectorAll('button[aria-label^="Conferir campo"]'))
      .filter((b) => b.getAttribute('aria-pressed') !== 'true')
      .filter((b) => !b.disabled)
      .map((b) => b.getAttribute('aria-label'))
  );
  if (!p.length) break;
  for (const aria of p) {
    await det.locator(`button[aria-label="${aria}"]`).first().click();
    await page.waitForTimeout(250);
  }
  await page.waitForTimeout(500);
}
console.log('campos conferidos.');

// ---- gate 2: 4 documentos (visualizador fora do painel de detalhe) ----
for (const nome of [
  'Certidão de nascimento',
  'Cartão de vacinação',
  'Documento de identificação do responsável',
  'Comprovante de residência',
]) {
  const aba = page.locator('button').filter({ hasText: nome }).last();
  if (!(await aba.count())) { console.log('aba ausente:', nome); continue; }
  await aba.click();
  await page.waitForTimeout(700);
  const validar = page.locator('button[aria-label="Validar documento"]');
  if (await validar.count()) {
    const b = validar.first();
    if (!(await b.isDisabled())) {
      await b.click();
      await page.waitForTimeout(900);
      console.log('validado:', nome);
    } else console.log('validar desabilitado:', nome);
  } else console.log('sem botao validar:', nome);
}

const aprovar = det.getByRole('button', { name: 'Aprovar rematrícula' }).first();
console.log('\naprovar habilitado?', !(await aprovar.isDisabled()));

// ---- dialogo de rejeicao (so inspecao: escolhe o desfecho e volta) ----
await det.getByRole('button', { name: 'Rejeitar', exact: true }).first().click();
await page.waitForTimeout(1500);
const conf = page.locator('[role="dialog"]').last();
await conf.getByText(/^Rejeitar solicitação$/).first().click();
await page.waitForTimeout(900);

console.log('\n--- DIALOGO APOS ESCOLHER "Rejeitar solicitação" ---');
console.log(await conf.innerText());
console.log('\n--- CAMPOS DE TEXTO ---');
console.log(JSON.stringify(await conf.evaluate((r) => ({
  textareas: Array.from(r.querySelectorAll('textarea')).map((el) => ({
    placeholder: el.placeholder, required: el.required, valor: el.value,
  })),
  inputs: Array.from(r.querySelectorAll('input')).map((el) => ({
    placeholder: el.placeholder, type: el.type, valor: el.value,
  })),
  botoes: Array.from(r.querySelectorAll('button'))
    .map((b) => (b.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 40))
    .filter(Boolean),
})), null, 1));

await page.screenshot({ path: 'qa/screenshots/50-dialogo-rejeitar-desfecho.png' });
await conf.getByRole('button', { name: 'Voltar' }).click().catch(() => undefined);
await page.waitForTimeout(1500);

// ---- aprovacao ----
const det2 = page.locator('[role="dialog"]').filter({ hasText: 'Dados e conferência' }).first();
const aprovar2 = det2.getByRole('button', { name: 'Aprovar rematrícula' }).first();
await aprovar2.click();
await page.waitForTimeout(1500);

const conf2 = page.locator('[role="dialog"]').last();
console.log('\n--- DIALOGO DE APROVACAO ---');
console.log(await conf2.innerText());
await page.screenshot({ path: 'qa/screenshots/50-dialogo-aprovar.png' });

await conf2.getByRole('button', { name: 'Aprovar rematrícula' }).click();
await page.waitForTimeout(3000);

console.log('\n--- TOASTS ---');
console.log(JSON.stringify(await page.locator('[role="status"], [role="alert"], [data-radix-toast-viewport]').allInnerTexts()));

await page.keyboard.press('Escape');
await page.waitForTimeout(1500);

const linha = page.locator('table tbody tr').filter({ hasText: 'QA AUTO' }).first();
console.log('\n--- LINHA APOS APROVACAO ---');
console.log((await linha.innerText()).replace(/\d{3}\.\d{3}\.\d{3}-\d{2}/g, 'CPF(omitido)'));

await browser.close();
