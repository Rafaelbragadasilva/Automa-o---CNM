/**
 * Regra de negocio: vincular a um responsavel novo um aluno que JA tem
 * responsavel principal (todo aluno criado pelo assistente tem um).
 *
 * GRAVA: 1 responsavel QA AUTO + 1 aluno QA AUTO (+ eventual vinculo).
 */
import { openAuthenticated, settle, login } from './session.mjs';

const BASE = 'https://cnm-borba.sasi.net';

function tagAlfabetico() {
  let n = Date.now() % 1e9;
  let out = '';
  for (let i = 0; i < 5; i++) {
    out = String.fromCharCode(65 + (n % 26)) + out;
    n = Math.floor(n / 26);
  }
  return out;
}

function cpf(base9) {
  const d = base9.split('').map(Number);
  let s = 0;
  d.forEach((x, i) => (s += x * (10 - i)));
  const d1 = s % 11 < 2 ? 0 : 11 - (s % 11);
  const c = [...d, d1];
  s = 0;
  c.forEach((x, i) => (s += x * (11 - i)));
  const d2 = s % 11 < 2 ? 0 : 11 - (s % 11);
  return `${base9}${d1}${d2}`;
}

const TAG = tagAlfabetico();
const NOME_RESP = `QA AUTO Responsavel ${TAG}`;
const NOME_ALUNO = `QA AUTO Aluno ${TAG}`;
const CPF_ALUNO = cpf('4' + String(Date.now() % 100000000).padStart(8, '0'));
const CPF_RESP = cpf('5' + String((Date.now() + 3) % 100000000).padStart(8, '0'));
const CPF_RESP_ALUNO = cpf('6' + String((Date.now() + 11) % 100000000).padStart(8, '0'));

const { browser, page } = await openAuthenticated();

async function ir(page, rota) {
  for (let i = 1; i <= 3; i++) {
    await page.goto(`${BASE}/provider/educacao/${rota}`, { waitUntil: 'domcontentloaded' });
    await settle(page, 2000);
    if (page.url().includes('/login')) {
      await login(page);
      continue;
    }
    return;
  }
  throw new Error(`Nao foi possivel abrir ${rota}`);
}

async function escolher(page, cb, filtro) {
  await cb.click();
  await page.locator('[role="option"]').first().waitFor({ state: 'visible' });
  const opcoes = await page.locator('[role="option"]').allInnerTexts();
  const alvo = opcoes.find((o) => (filtro ? filtro.test(o) : true));
  if (!alvo) throw new Error(`Nenhuma opcao casa com ${filtro}: ${opcoes.join('|')}`);
  await page.locator('[role="option"]').filter({ hasText: alvo }).first().click();
  await page.waitForTimeout(400);
  return alvo;
}

// ---------- 1. responsavel via formulario ----------
await ir(page, 'responsaveis');
await page.getByRole('button', { name: 'Cadastrar responsável' }).click();
const dlg = page.locator('[role="dialog"]').last();
await dlg.waitFor({ state: 'visible' });
await dlg.getByLabel('Nome completo *').fill(NOME_RESP);
await dlg.getByLabel('CPF *').fill(CPF_RESP);
await dlg.getByLabel('Telefone').fill('(92) 90000-0000');
await dlg.getByRole('button', { name: 'Salvar', exact: true }).click();
await page.waitForTimeout(2500);
console.log('responsavel criado:', NOME_RESP);

// ---------- 2. aluno via assistente ----------
await ir(page, 'alunos');
await page.getByRole('button', { name: 'Cadastrar aluno' }).click();
const dlgA = page.locator('[role="dialog"]').last();
await dlgA.waitFor({ state: 'visible' });
await dlgA.getByLabel('Nome completo *').fill(NOME_ALUNO);
await dlgA.getByLabel('CPF do aluno *').fill(CPF_ALUNO);
await dlgA.getByRole('textbox', { name: 'Data de nascimento', exact: true }).fill('2015-05-10');
await dlgA.getByRole('textbox', { name: 'Cidade natal', exact: true }).fill('Borba');
await escolher(page, dlgA.locator('[role="combobox"]').nth(0), /Feminino|Masculino/);
await escolher(page, dlgA.locator('[role="combobox"]').nth(1), /Parda|Branca|Preta|Indígena|Amarela/);
await dlgA.getByRole('button', { name: 'Próximo' }).click();
await page.waitForTimeout(1500);
await dlgA.getByLabel('CPF do responsável *').fill(CPF_RESP_ALUNO);
await dlgA.getByLabel('Nome do responsável *').fill(`QA AUTO Responsavel Aluno ${TAG}`);
await dlgA.getByLabel('Telefone').fill('(92) 90000-0000');
await escolher(page, dlgA.locator('[role="combobox"]').first(), /Mãe|Pai/);
await dlgA.getByRole('button', { name: 'Próximo' }).click();
await page.waitForTimeout(1500);
await dlgA.getByRole('textbox', { name: 'CEP', exact: true }).fill('69200-000');
await page.waitForTimeout(1200);
await dlgA.getByLabel('Logradouro *').fill('Rua QA AUTO');
await dlgA.getByLabel('Número').fill('123');
await dlgA.getByRole('button', { name: 'Próximo' }).click();
await page.waitForTimeout(1500);
const combos = dlgA.locator('[role="combobox"]');
for (let i = 0; i < (await combos.count()); i++) {
  try {
    await escolher(page, combos.nth(i), undefined);
  } catch {
    /* ignora */
  }
}
await dlgA.getByRole('button', { name: 'Próximo' }).click();
await page.waitForTimeout(1500);
await dlgA.getByRole('button', { name: 'Concluir' }).click();
await page.waitForTimeout(3000);
console.log('aluno criado:', NOME_ALUNO);

// ---------- 3. vincular o aluno (que ja tem responsavel) ao novo responsavel ----------
await ir(page, 'responsaveis');
await page.getByPlaceholder('Buscar por nome ou CPF').fill(NOME_RESP);
await page.waitForTimeout(2500);
await page.locator('table tbody tr').first().locator('td').first().click();
await page.waitForTimeout(2000);

const ficha = page.locator('[role="dialog"]').last();
await ficha.getByRole('tab', { name: /Alunos vinculados/i }).click();
await page.waitForTimeout(1000);
await ficha.getByPlaceholder('Buscar aluno pelo nome').first().fill(NOME_ALUNO);
await page.waitForTimeout(2500);

const opcao = page.locator('[role="option"], li').filter({ hasText: NOME_ALUNO }).first();
console.log('resultado da busca:', await opcao.count());
if (await opcao.count()) {
  await opcao.click();
  await page.waitForTimeout(1200);
}

const vincular = ficha.getByRole('button', { name: 'Vincular' }).first();
console.log('vincular habilitado:', await vincular.isEnabled());
if (await vincular.isEnabled()) {
  await vincular.click();
  await page.waitForTimeout(2500);
}

const toasts = await page.evaluate(() =>
  Array.from(document.querySelectorAll('[role="status"],[role="alert"],[data-radix-toast-viewport]'))
    .map((e) => (e.innerText || '').trim())
    .filter(Boolean)
);
console.log('\n--- toasts ---');
console.log(JSON.stringify(toasts, null, 1));

const painel = await ficha.evaluate((el) => {
  const t = (x) => (x.innerText || x.textContent || '').trim().replace(/\s+/g, ' ');
  return t(el).slice(0, 700);
});
console.log('\n--- painel do responsavel ---');
console.log(painel);
await page.screenshot({ path: 'qa/screenshots/68-vincular-com-principal.png' });

await browser.close();
