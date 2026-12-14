/**
 * Fecha o vinculo entre um responsavel "QA AUTO" e um aluno "QA AUTO":
 * busca o aluno na aba "Alunos vinculados", confirma e verifica o desfecho.
 *
 * GRAVA: 1 vinculo responsavel<->aluno.
 */
import { openAuthenticated, settle, login } from './session.mjs';

const BASE = 'https://cnm-borba.sasi.net';
const RESP = process.env.RESP_QA || '';
const ALUNO = process.env.ALUNO_QA || '';

const chamadas = [];
const { browser, page } = await openAuthenticated();
page.on('request', (req) => {
  const url = req.url();
  if (!/supabase|rest\/v1|\/rpc\//.test(url)) return;
  let corpo = null;
  try {
    const p = req.postData();
    if (p) {
      const j = JSON.parse(p);
      corpo = Array.isArray(j)
        ? j.map((x) => (x && typeof x === 'object' ? Object.keys(x) : typeof x))
        : j && typeof j === 'object'
          ? Object.keys(j)
          : typeof j;
    }
  } catch {
    corpo = 'nao-json';
  }
  chamadas.push({
    metodo: req.method(),
    caminho: url.replace(/^https?:\/\/[^/]+/, '').split('?')[0],
    corpo,
  });
});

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

console.log(`RESP: ${RESP} | ALUNO: ${ALUNO}`);

await ir(page, 'responsaveis');
await page.getByPlaceholder('Buscar por nome ou CPF').fill(RESP);
await page.waitForTimeout(2500);

await page.locator('table tbody tr').first().locator('td').first().click();
await page.waitForTimeout(2200);

const ficha = page.locator('[role="dialog"]').last();
await ficha.getByRole('tab', { name: /Alunos vinculados/i }).click();
await page.waitForTimeout(1200);

// busca o aluno dentro da aba
const busca = page.getByPlaceholder('Buscar aluno pelo nome').first();
await busca.fill(ALUNO);
await page.waitForTimeout(2500);

const resultados = await page.evaluate(() => {
  const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
  const candidatos = Array.from(document.querySelectorAll('[role="option"], li, [role="listbox"] *'));
  return candidatos.map((e) => ({ role: e.getAttribute('role'), texto: t(e).slice(0, 90) })).filter((x) => x.texto);
});
console.log('\n--- resultados da busca ---');
console.log(JSON.stringify(resultados, null, 1));
await page.screenshot({ path: 'qa/screenshots/64-busca-aluno.png' });

// clica no resultado que bate com o nome
const opcao = page
  .locator('[role="option"], li')
  .filter({ hasText: ALUNO })
  .first();
console.log('opcoes com o nome:', await opcao.count());
if (await opcao.count()) {
  await opcao.click();
  await page.waitForTimeout(1200);
}

// estado do painel antes de vincular
const antes = await ficha.evaluate((el) => {
  const t = (x) => (x.innerText || x.textContent || '').trim().replace(/\s+/g, ' ');
  return {
    botoes: Array.from(el.querySelectorAll('button')).map((b) => ({
      texto: t(b).slice(0, 30),
      disabled: b.disabled,
    })),
    texto: t(el).slice(0, 600),
  };
});
console.log('\n--- antes de vincular ---');
console.log(JSON.stringify(antes, null, 1));

// parentesco: combox "Mãe"
const cbParentesco = ficha.locator('[role="combobox"]').first();
if (await cbParentesco.count()) {
  await cbParentesco.click();
  await page.locator('[role="option"]').first().waitFor({ state: 'visible' });
  const opcoes = await page.locator('[role="option"]').allInnerTexts();
  console.log('parentescos:', JSON.stringify(opcoes));
  const alvo = opcoes.find((o) => /Mãe/i.test(o)) ?? opcoes[0];
  await page.locator('[role="option"]').filter({ hasText: alvo }).first().click();
  await page.waitForTimeout(500);
}

// clica em Vincular
const vincular = ficha.getByRole('button', { name: 'Vincular' }).first();
console.log('vincular habilitado:', await vincular.isEnabled());
await vincular.click();
await page.waitForTimeout(2500);

const toasts = await page.evaluate(() =>
  Array.from(document.querySelectorAll('[role="status"],[role="alert"],[data-radix-toast-viewport]'))
    .map((e) => (e.innerText || '').trim())
    .filter(Boolean)
);
console.log('\n--- toasts ---');
console.log(JSON.stringify(toasts, null, 1));
await page.screenshot({ path: 'qa/screenshots/64-vinculado.png' });

const depois = await ficha.evaluate((el) => {
  const t = (x) => (x.innerText || x.textContent || '').trim().replace(/\s+/g, ' ');
  return t(el).slice(0, 700);
});
console.log('\n--- painel depois ---');
console.log(depois);

await browser.close();
console.log('\n--- chamadas POST ---');
console.log(JSON.stringify(chamadas.filter((c) => c.metodo === 'POST'), null, 1));
