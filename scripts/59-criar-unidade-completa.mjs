/**
 * Cria uma unidade "QA AUTO" completa (3 etapas + serie/turma) e confere o
 * resultado na listagem e na ficha.
 *
 * GRAVA: 1 unidade QA AUTO + 1 serie/turma nela.
 */
import { openAuthenticated, settle } from './session.mjs';

const BASE = 'https://cnm-borba.sasi.net';
const TAG = new Date().toISOString().slice(11, 19).replace(/:/g, '');
const NOME = `QA AUTO Unidade ${TAG}`;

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

/** Escolhe a primeira opcao de um combobox (o menu vive fora do dialogo). */
async function escolher(page, cb, filtro) {
  await cb.click();
  await page.locator('[role="option"]').first().waitFor({ state: 'visible' });
  const opcoes = await page.locator('[role="option"]').allInnerTexts();
  console.log('  opcoes:', JSON.stringify(opcoes));
  const alvo = opcoes.find((o) => (filtro ? filtro.test(o) : true));
  if (!alvo) throw new Error(`Nenhuma opcao casa com ${filtro} em ${opcoes.join('|')}`);
  await page.locator('[role="option"]').filter({ hasText: alvo }).first().click();
  await page.waitForTimeout(400);
  return alvo;
}

console.log(`NOME: ${NOME}`);

await page.goto(`${BASE}/provider/educacao/unidades`, { waitUntil: 'domcontentloaded' });
await settle(page, 2500);

await page.getByRole('button', { name: 'Adicionar unidade' }).click();
const dlg = page.locator('[role="dialog"]').last();
await dlg.waitFor({ state: 'visible' });

// ---------- etapa 1 ----------
await dlg.getByLabel('Nome *').fill(NOME);
await dlg.getByLabel('Código INEP').fill(String(10000000 + (Date.now() % 9000000)));
await dlg.getByLabel('Diretor responsável').fill('QA AUTO Diretor');
await dlg.getByLabel('E-mail institucional').fill('qa.unidade@example.invalid');
await dlg.getByRole('button', { name: 'Próximo' }).click();
await page.waitForTimeout(1500);

// ---------- etapa 2 ----------
await dlg.getByRole('textbox', { name: 'CEP', exact: true }).fill('69200-000');
await page.waitForTimeout(2000);
await dlg.getByRole('textbox', { name: 'CEP', exact: true }).blur();
await page.waitForTimeout(800);
await dlg.getByRole('textbox', { name: 'Rua', exact: true }).fill('Rua QA AUTO');
await dlg.getByRole('textbox', { name: 'Número', exact: true }).fill('123');
await dlg.getByRole('textbox', { name: 'Complemento', exact: true }).fill('QA AUTO');
await dlg.getByRole('button', { name: 'Próximo' }).click();
await page.waitForTimeout(1500);

// ---------- etapa 3 ----------
await dlg.getByLabel('Ano letivo das turmas *').fill('2027');
await page.waitForTimeout(400);

await dlg.getByRole('button', { name: 'Adicionar série' }).click();
await page.waitForTimeout(1000);

const cbSerie = dlg.locator('[role="combobox"]').filter({ hasText: 'Selecione' }).first();
console.log('combo serie encontrado:', await cbSerie.count());
await escolher(page, cbSerie, /^\d/);

const cbTurno = dlg.locator('[role="combobox"]').filter({ hasText: 'Matutino' }).first();
await escolher(page, cbTurno, /Matutino|Integral|Vespertino/);

const cap = dlg.getByLabel('Capacidade *');
await cap.fill('25');
await page.waitForTimeout(500);

const estadoSerie = await dlg.evaluate((el) => {
  const t = (x) => (x.innerText || x.textContent || '').trim().replace(/\s+/g, ' ');
  return {
    inputs: Array.from(el.querySelectorAll('input')).map((i) => ({
      rotulo: i.getAttribute('aria-label') || i.placeholder || '',
      valor: i.value,
    })),
    rodape: t(el).slice(-260),
  };
});
console.log('\n--- estado da serie antes de concluir ---');
console.log(JSON.stringify(estadoSerie, null, 1));

// ---------- concluir ----------
await dlg.getByRole('button', { name: 'Concluir' }).click();
await page.waitForTimeout(3500);

const toasts = await page.evaluate(() =>
  Array.from(document.querySelectorAll('[role="status"],[role="alert"],[data-radix-toast-viewport]'))
    .map((e) => (e.innerText || '').trim())
    .filter(Boolean)
);
console.log('\n--- toasts ---');
console.log(JSON.stringify(toasts, null, 1));

await page.screenshot({ path: 'qa/screenshots/59-unidade-criada.png' });

// ---------- listagem ----------
await page.goto(`${BASE}/provider/educacao/unidades`, { waitUntil: 'domcontentloaded' });
await settle(page, 2500);

const listagem = await page.evaluate((nome) => {
  const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
  const linha = Array.from(document.querySelectorAll('table tbody tr')).find((tr) =>
    t(tr).includes(nome)
  );
  return {
    encontrou: !!linha,
    linha: linha ? t(linha) : null,
    cabecalho: Array.from(document.querySelectorAll('table thead th')).map((e) => t(e)),
    paginacao: t(
      Array.from(document.querySelectorAll('div')).find((d) => /Mostrando/.test(t(d)) && t(d).length < 80) ??
        document.createElement('div')
    ),
  };
}, NOME);
console.log('\n--- listagem ---');
console.log(JSON.stringify(listagem, null, 1));

// ---------- ficha ----------
await page.getByText(NOME, { exact: true }).first().click();
await page.waitForTimeout(2200);
const ficha = page.locator('[role="dialog"]').last();
const abas = await ficha.locator('[role="tab"]').allInnerTexts();
console.log('\n--- abas da ficha ---', JSON.stringify(abas));
await ficha.getByRole('tab', { name: /Turmas e vagas/i }).click();
await page.waitForTimeout(1500);
console.log('--- ficha: turmas e vagas ---');
console.log((await ficha.innerText()).replace(/\n{2,}/g, '\n').slice(0, 700));
await page.screenshot({ path: 'qa/screenshots/59-unidade-ficha.png' });

await browser.close();
console.log('\n--- chamadas de API ---');
console.log(JSON.stringify(chamadas, null, 1));
