/**
 * Cadastro de um responsavel "QA AUTO" (formulario de uma etapa) e o
 * vinculo com um aluno "QA AUTO" ja existente.
 *
 * GRAVA: 1 responsavel QA AUTO + 1 vinculo responsavel<->aluno.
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
const NOME_ALUNO = process.env.ALUNO_QA || '';
const CPF_RESP = cpf('3' + String(Date.now() % 100000000).padStart(8, '0'));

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

/** Navega para uma rota refazendo o login se a sessao cair. */
async function ir(page, rota, marcador) {
  for (let i = 1; i <= 3; i++) {
    await page.goto(`${BASE}/provider/educacao/${rota}`, { waitUntil: 'domcontentloaded' });
    await settle(page, 2000);
    if (page.url().includes('/login')) {
      console.warn(`[navegar] sessao perdida em ${rota}; refazendo o login`);
      await login(page);
      continue;
    }
    if (marcador) await page.getByPlaceholder(marcador).first().waitFor({ state: 'visible', timeout: 20000 });
    return;
  }
  throw new Error(`Nao foi possivel abrir ${rota}`);
}

async function dump(page, rotulo, seletor = '[role="dialog"]') {
  const dlg = page.locator(seletor).last();
  await dlg.waitFor({ state: 'visible', timeout: 15000 });
  const info = await dlg.evaluate((el) => {
    const t = (x) => (x.innerText || x.textContent || '').trim().replace(/\s+/g, ' ');
    return {
      rotulos: Array.from(el.querySelectorAll('label')).map((l) => t(l)).filter(Boolean),
      controles: Array.from(el.querySelectorAll('input,select,textarea,[role="combobox"]')).map((c) => ({
        type: c.getAttribute('type'),
        placeholder: (c.getAttribute('placeholder') || '').slice(0, 28),
        role: c.getAttribute('role'),
        valor: c.getAttribute('type') === 'file' ? 'arquivo' : (c.value || ''),
      })),
      botoes: Array.from(el.querySelectorAll('button')).map((b) => t(b).slice(0, 40)).filter(Boolean),
      texto: t(el).slice(0, 900),
    };
  });
  console.log(`\n=== ${rotulo} ===`);
  console.log(JSON.stringify(info, null, 1));
  return info;
}

console.log(`RESP: ${NOME_RESP} | ALUNO: ${NOME_ALUNO}`);

// ---------- cadastro do responsavel ----------
await ir(page, 'responsaveis', 'Buscar por nome ou CPF');
await page.getByRole('button', { name: 'Cadastrar responsável' }).click();
const dlg = page.locator('[role="dialog"]').last();
await dlg.waitFor({ state: 'visible' });

await dlg.getByLabel('Nome completo *').fill(NOME_RESP);
await dlg.getByLabel('CPF *').fill(CPF_RESP);
await dlg.getByLabel('Telefone').fill('(92) 90000-0000');
await dlg.getByLabel('E-mail').fill('qa.responsavel@example.invalid');
await dlg.getByRole('textbox', { name: 'Data de nascimento', exact: true }).fill('1985-03-10');
await dlg.getByRole('textbox', { name: 'Rua', exact: true }).fill('Rua QA AUTO');
await dlg.getByRole('textbox', { name: 'Número', exact: true }).fill('123');

await page.screenshot({ path: 'qa/screenshots/63-responsavel-form.png' });
await dlg.getByRole('button', { name: 'Salvar', exact: true }).click();
await page.waitForTimeout(3000);

const toasts = await page.evaluate(() =>
  Array.from(document.querySelectorAll('[role="status"],[role="alert"],[data-radix-toast-viewport]'))
    .map((e) => (e.innerText || '').trim())
    .filter(Boolean)
);
console.log('\n--- toasts do cadastro ---');
console.log(JSON.stringify(toasts, null, 1));
await page.screenshot({ path: 'qa/screenshots/63-responsavel-criado.png' });

// a listagem ainda esta no dialogo? dump do estado
await dump(page, 'apos salvar (estado do dialogo)');
await page.keyboard.press('Escape');
await page.waitForTimeout(800);

// ---------- listagem e busca ----------
await ir(page, 'responsaveis', 'Buscar por nome ou CPF');
await page.getByPlaceholder('Buscar por nome ou CPF').fill(NOME_RESP);
await page.waitForTimeout(2500);
const linhas = await page.evaluate(() => {
  const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
  return Array.from(document.querySelectorAll('table tbody tr')).map((tr) => t(tr));
});
console.log('\n--- busca por responsavel ---');
console.log(JSON.stringify(linhas, null, 1));

// ---------- ficha e vinculo ----------
if (linhas.length === 0) {
  console.log('!! responsavel nao apareceu na busca');
} else {
  await page.locator('table tbody tr').first().locator('td').first().click();
  await page.waitForTimeout(2200);
  const ficha = page.locator('[role="dialog"]').last();
  await ficha.getByRole('tab', { name: /Alunos vinculados/i }).click();
  await page.waitForTimeout(1200);

  const vincular = ficha.getByRole('button', { name: 'Vincular' }).first();
  console.log('botao Vincular:', await vincular.count());
  await vincular.click();
  await page.waitForTimeout(1500);
  await dump(page, 'RESPONSAVEL - dialogo Vincular');

  // busca do aluno dentro do dialogo
  const busca = page.getByPlaceholder('Buscar aluno pelo nome').first();
  if ((await busca.count()) > 0 && NOME_ALUNO) {
    await busca.fill(NOME_ALUNO);
    await page.waitForTimeout(2000);
    const opcoes = await page.evaluate(() => {
      const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
      return Array.from(document.querySelectorAll('[role="option"], li')).map((e) => t(e)).filter((x) => x && x.length < 120);
    });
    console.log('\n--- resultados da busca de aluno ---');
    console.log(JSON.stringify(opcoes, null, 1));
  }
}

await browser.close();
console.log('\n--- chamadas POST ---');
console.log(JSON.stringify(chamadas.filter((c) => c.metodo === 'POST'), null, 1));
