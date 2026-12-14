/**
 * Regra do vinculo, com casamento de nome EXATO nos botoes:
 * selecionar o aluno na busca ja cria o vinculo? e o que o botao
 * "Vincular" do formulario faz?
 *
 * GRAVA: 1 responsavel QA AUTO + possiveis vinculos.
 */
import { openAuthenticated, settle, login } from './session.mjs';

const BASE = 'https://cnm-borba.sasi.net';
const ALUNO = process.env.ALUNO_QA || '';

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
const CPF_RESP = cpf('7' + String(Date.now() % 100000000).padStart(8, '0'));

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

async function estado(page, rotulo) {
  const d = await page.evaluate(() => {
    const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
    return Array.from(document.querySelectorAll('[role="dialog"]')).map((el) => ({
      botoes: Array.from(el.querySelectorAll('button')).map((b) => ({
        texto: t(b).slice(0, 26),
        disabled: b.disabled,
        exato: t(b).toLowerCase(),
      })),
      texto: t(el).slice(0, 420),
    }));
  });
  console.log(`\n=== ${rotulo} ===`);
  console.log(JSON.stringify(d, null, 1));
}

// ---------- responsavel novo ----------
await ir(page, 'responsaveis');
await page.getByRole('button', { name: 'Cadastrar responsável' }).click();
const dlg = page.locator('[role="dialog"]').last();
await dlg.waitFor({ state: 'visible' });
await dlg.getByLabel('Nome completo *').fill(NOME_RESP);
await dlg.getByLabel('CPF *').fill(CPF_RESP);
await dlg.getByLabel('Telefone').fill('(92) 90000-0000');
await dlg.getByRole('button', { name: 'Salvar', exact: true }).click();
await page.waitForTimeout(2500);
console.log('RESP:', NOME_RESP);

const ficha = page.locator('[role="dialog"]').last();
await ficha.getByRole('tab', { name: /Alunos vinculados/i }).click();
await page.waitForTimeout(1000);
await estado(page, '1. responsavel novo (ficha em Alunos vinculados)');

// ---------- busca do aluno ----------
await ficha.getByPlaceholder('Buscar aluno pelo nome').first().fill(ALUNO);
await page.waitForTimeout(2500);
const opcao = page.locator('[role="option"], li').filter({ hasText: ALUNO }).first();
console.log('\nresultados da busca:', await opcao.count());
await opcao.click();
await page.waitForTimeout(1500);
await estado(page, '2. depois de selecionar o aluno');

// ---------- botao Vincular (nome exato) ----------
const botoes = page.locator('[role="dialog"]').last().getByRole('button');
const nomes = await botoes.evaluateAll((els) => els.map((e) => (e.innerText || '').trim()));
console.log('\nbotoes do painel:', JSON.stringify(nomes));

const vincular = page.locator('[role="dialog"]').last().getByRole('button', { name: 'Vincular', exact: true });
console.log('vincular (exato) count:', await vincular.count(), 'enabled:', await vincular.first().isEnabled());

const marcarPrincipal = page
  .locator('[role="dialog"]')
  .last()
  .getByRole('checkbox');
console.log('checkbox "responsavel principal":', await marcarPrincipal.count());
if ((await marcarPrincipal.count()) > 0) {
  await marcarPrincipal.first().click();
  await page.waitForTimeout(500);
  console.log('estado do checkbox:', await marcarPrincipal.first().getAttribute('aria-checked'));
}

await vincular.first().click();
await page.waitForTimeout(2500);
await estado(page, '3. depois de clicar Vincular (exato)');

// ---------- listagem ----------
await ir(page, 'responsaveis');
await page.getByPlaceholder('Buscar por nome ou CPF').fill(NOME_RESP);
await page.waitForTimeout(2500);
const linha = await page.evaluate(() => {
  const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
  return Array.from(document.querySelectorAll('table tbody tr')).map((tr) =>
    Array.from(tr.querySelectorAll('td')).map((td) => t(td))
  );
});
console.log('\n--- listagem (celulas) ---');
console.log(JSON.stringify(linha, null, 1));

await browser.close();
