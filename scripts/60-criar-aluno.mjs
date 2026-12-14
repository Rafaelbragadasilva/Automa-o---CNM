/**
 * Cadastro de um aluno "QA AUTO" pelo assistente de 5 etapas (Rede
 * educacional) e verificacao dos efeitos colaterais:
 *
 * - a ficha do responsavel e criada em Responsaveis?
 * - o aluno aparece na listagem de Alunos?
 * - um pedido de matricula aparece na Central?
 *
 * GRAVA: 1 aluno QA AUTO + 1 responsavel QA AUTO + possivelmente 1 solicitacao.
 */
import { openAuthenticated, settle } from './session.mjs';

const BASE = 'https://cnm-borba.sasi.net';
const TAG = new Date().toISOString().slice(11, 19).replace(/:/g, '');
const NOME = `QA AUTO Aluno ${TAG}`;
const NOME_RESP = `QA AUTO Responsavel ${TAG}`;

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

const CPF_ALUNO = cpf('1' + String(Date.now() % 100000000).padStart(8, '0'));
const CPF_RESP = cpf('2' + String((Date.now() + 7) % 100000000).padStart(8, '0'));

const { browser, page } = await openAuthenticated();

/** Escolhe uma opcao de combobox a partir do texto exibido. */
async function escolher(page, cb, filtro) {
  await cb.click();
  await page.locator('[role="option"]').first().waitFor({ state: 'visible' });
  const opcoes = await page.locator('[role="option"]').allInnerTexts();
  console.log('  opcoes:', JSON.stringify(opcoes));
  const alvo = opcoes.find((o) => (filtro ? filtro.test(o) : true));
  if (!alvo) throw new Error(`Nenhuma opcao casa com ${filtro}: ${opcoes.join('|')}`);
  await page.locator('[role="option"]').filter({ hasText: alvo }).first().click();
  await page.waitForTimeout(400);
  return alvo;
}

/** Estrutura do dialogo atual. */
async function dump(page, rotulo) {
  const dlg = page.locator('[role="dialog"]').last();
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
      texto: t(el).slice(0, 1100),
    };
  });
  console.log(`\n=== ${rotulo} ===`);
  console.log(JSON.stringify(info, null, 1));
  return info;
}

/** Quantas linhas a listagem de uma rota tem. */
async function contarLinhas(page, rota) {
  await page.goto(`${BASE}/provider/educacao/${rota}`, { waitUntil: 'domcontentloaded' });
  await settle(page, 2000);
  const n = await page.locator('table tbody tr').count();
  const pag = await page.evaluate(() => {
    const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
    const d = Array.from(document.querySelectorAll('div')).find((x) => /Mostrando/.test(t(x)) && t(x).length < 80);
    return d ? t(d) : '';
  });
  return { n, pag };
}

console.log(`NOME: ${NOME}`);
console.log(`CPF aluno: ${CPF_ALUNO} | CPF resp: ${CPF_RESP}`);

// ---------- antes ----------
const antesResp = await contarLinhas(page, 'responsaveis');
const antesMat = await contarLinhas(page, 'matriculas');
console.log('\n--- antes ---');
console.log('responsaveis:', JSON.stringify(antesResp), '| matriculas:', JSON.stringify(antesMat));

// ---------- assistente do aluno ----------
await page.goto(`${BASE}/provider/educacao/alunos`, { waitUntil: 'domcontentloaded' });
await settle(page, 2500);

await page.getByRole('button', { name: 'Cadastrar aluno' }).click();
const dlg = page.locator('[role="dialog"]').last();
await dlg.waitFor({ state: 'visible' });

// etapa 1: pessoal
await dlg.getByLabel('Nome completo *').fill(NOME);
await dlg.getByLabel('CPF do aluno *').fill(CPF_ALUNO);
await dlg.getByRole('textbox', { name: 'Data de nascimento', exact: true }).fill('2015-05-10');
await dlg.getByRole('textbox', { name: 'Cidade natal', exact: true }).fill('Borba');

const combosPessoal = dlg.locator('[role="combobox"]');
console.log('combos etapa 1:', await combosPessoal.count(), JSON.stringify(await combosPessoal.allInnerTexts()));
await escolher(page, combosPessoal.nth(0), /Feminino|Masculino/);
await escolher(page, combosPessoal.nth(1), /Parda|Branca|Preta|Indígena|Amarela/);

await dlg.getByRole('button', { name: 'Próximo' }).click();
await page.waitForTimeout(1500);

// etapa 2: responsavel
await dump(page, 'ALUNO - etapa 2 (responsavel)');
await dlg.getByLabel('CPF do responsável *').fill(CPF_RESP);
await dlg.getByLabel('Nome do responsável *').fill(NOME_RESP);
await dlg.getByLabel('Telefone').fill('(92) 90000-0000');

const combosResp = dlg.locator('[role="combobox"]');
await escolher(page, combosResp.first(), /Mãe|Pai|Avó|Tutor/);

await dlg.getByRole('button', { name: 'Próximo' }).click();
await page.waitForTimeout(1500);

// etapa 3: endereco
await dump(page, 'ALUNO - etapa 3 (endereco)');
await dlg.getByRole('textbox', { name: 'CEP', exact: true }).fill('69200-000');
await page.waitForTimeout(1800);
await dlg.getByRole('textbox', { name: 'CEP', exact: true }).blur();
await page.waitForTimeout(700);
await dlg.getByRole('textbox', { name: 'Rua', exact: true }).fill('Rua QA AUTO');
await dlg.getByRole('textbox', { name: 'Número', exact: true }).fill('123');
await dlg.getByRole('button', { name: 'Próximo' }).click();
await page.waitForTimeout(1500);

// etapa 4: matricula
await dump(page, 'ALUNO - etapa 4 (matricula)');
await dlg.getByRole('button', { name: 'Próximo' }).click();
await page.waitForTimeout(1500);

// etapa 5: beneficios
await dump(page, 'ALUNO - etapa 5 (beneficios)');

await browser.close();
