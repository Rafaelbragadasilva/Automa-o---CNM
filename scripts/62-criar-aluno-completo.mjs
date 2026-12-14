/**
 * Cadastro completo de um aluno "QA AUTO" (assistente de 5 etapas) e
 * verificacao dos efeitos colaterais:
 *
 * - ficha do responsavel criada em Responsaveis?
 * - aluno na listagem de Alunos?
 * - pedido de matricula criado na Central?
 *
 * GRAVA: 1 aluno QA AUTO + 1 responsavel QA AUTO (+ 1 solicitacao, se houver).
 *
 * Nota: o assistente exige nome "so com letras" (ver script 61), por isso o
 * sufixo unico e alfabetico.
 */
import { openAuthenticated, settle } from './session.mjs';

const BASE = 'https://cnm-borba.sasi.net';

/** Sufixo unico em letras (o nome do aluno nao aceita digitos). */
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
const NOME = `QA AUTO Aluno ${TAG}`;
const NOME_RESP = `QA AUTO Responsavel ${TAG}`;
const CPF_ALUNO = cpf('1' + String(Date.now() % 100000000).padStart(8, '0'));
const CPF_RESP = cpf('2' + String((Date.now() + 13) % 100000000).padStart(8, '0'));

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

async function escolher(page, cb, filtro) {
  await cb.click();
  await page.locator('[role="option"]').first().waitFor({ state: 'visible' });
  const opcoes = await page.locator('[role="option"]').allInnerTexts();
  console.log('  opcoes:', JSON.stringify(opcoes));
  const alvo = opcoes.find((o) => (filtro ? filtro.test(o) : true));
  if (!alvo) throw new Error(`Nenhuma opcao casa com ${filtro}: ${opcoes.join('|')}`);
  await page.locator('[role="option"]').filter({ hasText: alvo }).first().click();
  await page.waitForTimeout(500);
  return alvo;
}

/** Preenche um campo somente se ele existir na etapa. */
async function preencher(dlg, rotulo, valor) {
  const campo = dlg.getByLabel(rotulo).first();
  if ((await campo.count()) === 0) {
    console.log(`  (campo ausente: ${rotulo})`);
    return false;
  }
  await campo.fill(valor);
  await page.waitForTimeout(200);
  return true;
}

async function dump(page, rotulo) {
  const dlg = page.locator('[role="dialog"]').last();
  const info = await dlg.evaluate((el) => {
    const t = (x) => (x.innerText || x.textContent || '').trim().replace(/\s+/g, ' ');
    return {
      rotulos: Array.from(el.querySelectorAll('label')).map((l) => t(l)).filter(Boolean),
      botoes: Array.from(el.querySelectorAll('button')).map((b) => t(b).slice(0, 40)).filter(Boolean),
      msgs: [...new Set(
        Array.from(el.querySelectorAll('[role="alert"],p,span'))
          .map((e) => t(e))
          .filter((x) => /informe|inválido|escolha|preencha|obrigatór/i.test(x) && x.length < 120)
      )],
      texto: t(el).slice(0, 900),
    };
  });
  console.log(`\n=== ${rotulo} ===`);
  console.log(JSON.stringify(info, null, 1));
  return info;
}

async function contarLinhas(page, rota) {
  await page.goto(`${BASE}/provider/educacao/${rota}`, { waitUntil: 'domcontentloaded' });
  await settle(page, 2000);
  return {
    n: await page.locator('table tbody tr').count(),
    pag: await page.evaluate(() => {
      const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
      const d = Array.from(document.querySelectorAll('div')).find((x) => /Mostrando/.test(t(x)) && t(x).length < 80);
      return d ? t(d) : '';
    }),
  };
}

console.log(`NOME: ${NOME} | RESP: ${NOME_RESP}`);

const antesResp = await contarLinhas(page, 'responsaveis');
const antesMat = await contarLinhas(page, 'matriculas');
console.log('\n--- antes ---');
console.log('responsaveis:', JSON.stringify(antesResp), '| matriculas:', JSON.stringify(antesMat));

// ---------- assistente ----------
await page.goto(`${BASE}/provider/educacao/alunos`, { waitUntil: 'domcontentloaded' });
await settle(page, 2500);
await page.getByRole('button', { name: 'Cadastrar aluno' }).click();
const dlg = page.locator('[role="dialog"]').last();
await dlg.waitFor({ state: 'visible' });

// etapa 1: pessoal
await dlg.getByLabel('Nome completo *').fill(NOME);
await dlg.getByLabel('CPF do aluno *').fill(CPF_ALUNO);
await preencher(dlg, 'Data de nascimento', '2015-05-10');
await preencher(dlg, 'Cidade natal', 'Borba');
const combos = dlg.locator('[role="combobox"]');
await escolher(page, combos.nth(0), /Feminino|Masculino/);
await escolher(page, combos.nth(1), /Parda|Branca|Preta|Indígena|Amarela/);
await dlg.getByRole('button', { name: 'Próximo' }).click();
await page.waitForTimeout(1800);

// etapa 2: responsavel
await dump(page, 'ALUNO - etapa 2 (responsavel)');
await dlg.getByLabel('CPF do responsável *').fill(CPF_RESP);
await dlg.getByLabel('Nome do responsável *').fill(NOME_RESP);
await preencher(dlg, 'Telefone', '(92) 90000-0000');
await escolher(page, dlg.locator('[role="combobox"]').first(), /Mãe|Pai|Avó|Tutor/);
await dlg.getByRole('button', { name: 'Próximo' }).click();
await page.waitForTimeout(1800);

// etapa 3: endereco
await dump(page, 'ALUNO - etapa 3 (endereco)');
await preencher(dlg, 'CEP', '69200-000');
await page.waitForTimeout(1500);
await preencher(dlg, 'Rua', 'Rua QA AUTO');
await preencher(dlg, 'Logradouro', 'Rua QA AUTO');
await preencher(dlg, 'Número', '123');
await preencher(dlg, 'Bairro / comunidade', 'Bairro QA AUTO');
await preencher(dlg, 'Bairro', 'Bairro QA AUTO');
await preencher(dlg, 'Cidade', 'Borba');
await dlg.getByRole('button', { name: 'Próximo' }).click();
await page.waitForTimeout(1800);

// etapa 4: matricula
await dump(page, 'ALUNO - etapa 4 (matricula)');
const combosEtapa4 = dlg.locator('[role="combobox"]');
console.log('combos etapa 4:', await combosEtapa4.count());
for (let i = 0; i < (await combosEtapa4.count()); i++) {
  try {
    await escolher(page, combosEtapa4.nth(i), undefined);
  } catch (e) {
    console.log('  (falhou no combo', i, String(e).slice(0, 80), ')');
  }
}
await dlg.getByRole('button', { name: 'Próximo' }).click();
await page.waitForTimeout(1800);

// etapa 5: beneficios
await dump(page, 'ALUNO - etapa 5 (beneficios)');

const finalizar = dlg.getByRole('button', { name: /Concluir|Enviar|Finalizar|Cadastrar aluno/i });
console.log('botoes de finalizacao:', await finalizar.count());
await finalizar.first().click();
await page.waitForTimeout(3500);

const toasts = await page.evaluate(() =>
  Array.from(document.querySelectorAll('[role="status"],[role="alert"],[data-radix-toast-viewport]'))
    .map((e) => (e.innerText || '').trim())
    .filter(Boolean)
);
console.log('\n--- toasts ---');
console.log(JSON.stringify(toasts, null, 1));
await page.screenshot({ path: 'qa/screenshots/62-aluno-criado.png' });

// ---------- depois ----------
const depoisResp = await contarLinhas(page, 'responsaveis');
const depoisMat = await contarLinhas(page, 'matriculas');
console.log('\n--- depois ---');
console.log('responsaveis:', JSON.stringify(depoisResp), '| matriculas:', JSON.stringify(depoisMat));

// busca pelo responsavel criado
await page.getByPlaceholder('Buscar por nome ou CPF').fill(NOME_RESP);
await page.waitForTimeout(2500);
const respRows = await page.evaluate(() => {
  const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
  return Array.from(document.querySelectorAll('table tbody tr')).map((tr) => t(tr));
});
console.log('\n--- busca por responsavel ---');
console.log(JSON.stringify(respRows, null, 1));

// busca pelo aluno criado
await page.goto(`${BASE}/provider/educacao/alunos`, { waitUntil: 'domcontentloaded' });
await settle(page, 2000);
await page.getByPlaceholder('Buscar por nome do aluno').fill(NOME);
await page.waitForTimeout(2500);
const alunoRows = await page.evaluate(() => {
  const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
  return Array.from(document.querySelectorAll('table tbody tr')).map((tr) => t(tr));
});
console.log('\n--- busca por aluno ---');
console.log(JSON.stringify(alunoRows, null, 1));

await browser.close();
console.log('\n--- chamadas de API ---');
console.log(JSON.stringify(chamadas.filter((c) => c.metodo === 'POST'), null, 1));
