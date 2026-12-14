import { mkdirSync } from 'node:fs';
import { openAuthenticated, settle } from './session.mjs';
import { makeCpf, formatCpf, makePhone } from '../tests/helpers/cpf.ts';

mkdirSync('qa/screenshots', { recursive: true });

const BASE = 'https://cnm-borba.sasi.net';
const STAMP = '0202';
const NOME = `QA AUTO Aluno ${STAMP}`;
const RESP = `QA AUTO Responsavel ${STAMP}`;

const net = [];
const { browser, page } = await openAuthenticated();
page.on('request', (r) => {
  const u = r.url();
  if (/\.(png|jpg|jpeg|svg|gif|woff2?|css|ico)$/.test(u)) return;
  net.push(`${r.method()} ${u.replace('https://cnm-borba.sasi.net', '').replace('https://gwrklbvzuhyaslkgxoxh.supabase.co', '[sb]').split('?')[0]}`);
});

await page.goto(BASE + '/provider/educacao/matriculas', { waitUntil: 'domcontentloaded' });
await settle(page, 2500);

// ---- cria uma solicitacao nova ----
await page.getByRole('button', { name: 'Nova solicitação' }).click();
await settle(page, 1200);
const dlg = page.locator('[role="dialog"]').first();

await dlg.getByLabel(/^Nome completo/).fill(NOME);
await dlg.getByLabel(/^CPF do aluno/).fill(formatCpf(makeCpf('111444777')));
await dlg.getByLabel(/^Data de nascimento/).fill('2016-08-08');
await dlg.getByLabel(/^Nome do responsável/).fill(RESP);
await dlg.getByLabel(/^Telefone/).fill(makePhone('92', '981234568'));
await dlg.getByRole('button', { name: 'Continuar' }).click();
await settle(page, 900);

await dlg.getByLabel(/^Logradouro/).fill('Rua QA Rejeicao');
await dlg.getByLabel(/^Número/).fill('200');
await dlg.getByRole('button', { name: 'Continuar' }).click();
await settle(page, 900);
await dlg.getByRole('button', { name: 'Continuar' }).click();
await settle(page, 900);

await dlg.locator('[role="combobox"]').first().click();
await page.waitForTimeout(600);
await page.locator('[role="option"]').first().click();
await settle(page, 800);
await dlg.locator('[role="combobox"]').nth(1).click();
await page.waitForTimeout(600);
await page.locator('[role="option"]').first().click();
await settle(page, 800);

await dlg.getByRole('button', { name: 'Enviar solicitação' }).click();
await settle(page, 2500);

const toastCriacao = await page.evaluate(() =>
  Array.from(document.querySelectorAll('[role="status"],[role="alert"]'))
    .map((e) => (e.innerText || '').trim().replace(/\s+/g, ' '))
    .filter(Boolean)
);
console.log('toast criação:', JSON.stringify(toastCriacao));

// ---- abre a solicitação ----
const linha = page.locator('table tbody tr').filter({ hasText: NOME }).first();
await linha.click();
await page.locator('[role="dialog"]').waitFor({ state: 'visible' });
await page.locator('button[aria-label^="Conferir campo"]').first().waitFor({ state: 'visible' });
await settle(page, 1000);

// ---- REJEITAR ----
console.log('\n>>> clicando em Rejeitar');
await page.getByRole('button', { name: 'Rejeitar', exact: true }).first().click();
await page.waitForTimeout(900);

const conf = page.locator('[role="dialog"]').last();
console.log('=== TEXTO DO DIALOGO DE REJEICAO ===');
console.log(await conf.innerText());

const els = await conf.evaluate((el) => {
  const t = (e) => (e.innerText || e.textContent || '').trim().replace(/\s+/g, ' ');
  return {
    labels: Array.from(el.querySelectorAll('label')).map((l) => t(l)),
    inputs: Array.from(el.querySelectorAll('input,textarea,select')).map((i) => ({
      tag: i.tagName.toLowerCase(),
      type: i.getAttribute('type'),
      placeholder: i.getAttribute('placeholder'),
      required: i.required === true,
    })),
    buttons: Array.from(el.querySelectorAll('button')).map((b) => ({
      text: t(b).slice(0, 40),
      disabled: b.disabled === true,
    })),
  };
});
console.log('\n=== ELEMENTOS ===');
console.log(JSON.stringify(els, null, 1));
await conf.screenshot({ path: 'qa/screenshots/26-confirmacao-rejeitar.png' });

// preenche o motivo, se houver
const textarea = conf.locator('textarea');
if (await textarea.count()) {
  await textarea.first().fill('Documentação incompleta para fins de teste automatizado (QA).');
}
const input = conf.locator('input:not([type="checkbox"]):not([type="radio"])');
if (await input.count()) {
  await input.first().fill('Motivo de teste automatizado QA');
}

net.length = 0;
const confirmar = conf
  .getByRole('button')
  .filter({ hasText: /Rejeitar/i })
  .last();
console.log('\n>>> confirmando com:', await confirmar.innerText());
await confirmar.click();
await settle(page, 3000);

console.log('\n=== NET ===');
console.log([...new Set(net)].join('\n') || '(nenhuma)');

console.log('\n=== TOASTS ===');
console.log(
  JSON.stringify(
    await page.evaluate(() =>
      Array.from(document.querySelectorAll('[role="status"],[role="alert"]'))
        .map((e) => (e.innerText || '').trim().replace(/\s+/g, ' '))
        .filter(Boolean)
    ),
    null,
    1
  )
);

await page.screenshot({ path: 'qa/screenshots/26-pos-rejeicao.png', fullPage: true });

// status na lista
await page.keyboard.press('Escape');
await settle(page, 1500);
const linhaStatus = await page
  .locator('table tbody tr')
  .filter({ hasText: NOME })
  .first()
  .innerText();
console.log('\n=== LINHA NA LISTA ===\n' + linhaStatus.replace(/\s+/g, ' '));

await browser.close();
