/**
 * Depuracao: por que o "Proximo" da etapa 1 (Pessoal) do assistente de aluno
 * nao avanca?
 *
 * Read-only: nada e salvo (o wizard e fechado com Cancelar).
 */
import { openAuthenticated, settle } from './session.mjs';

const BASE = 'https://cnm-borba.sasi.net';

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

const TAG = new Date().toISOString().slice(11, 19).replace(/:/g, '');
const NOME = `QA AUTO Aluno ${TAG}`;
const CPF_ALUNO = cpf('1' + String(Date.now() % 100000000).padStart(8, '0'));

const { browser, page } = await openAuthenticated();

page.on('console', (m) => {
  if (m.type() === 'error') console.log('[console.error]', m.text().slice(0, 200));
});

async function estado(page, rotulo) {
  const dlg = page.locator('[role="dialog"]').last();
  const info = await dlg.evaluate((el) => {
    const t = (x) => (x.innerText || x.textContent || '').trim().replace(/\s+/g, ' ');
    const botoes = Array.from(el.querySelectorAll('button')).map((b) => ({
      texto: t(b).slice(0, 30),
      disabled: b.disabled,
      ariaDisabled: b.getAttribute('aria-disabled'),
    }));
    const msgs = Array.from(el.querySelectorAll('[role="alert"],p,span,div'))
      .map((e) => t(e))
      .filter((x) => /informe|inválido|escolha|obrigatór|selecione|preencha/i.test(x) && x.length < 120);
    return {
      botoes,
      msgs: [...new Set(msgs)],
      indicador: t(el).slice(0, 120),
    };
  });
  console.log(`\n--- ${rotulo} ---`);
  console.log(JSON.stringify(info, null, 1));
  return info;
}

await page.goto(`${BASE}/provider/educacao/alunos`, { waitUntil: 'domcontentloaded' });
await settle(page, 2500);
await page.getByRole('button', { name: 'Cadastrar aluno' }).click();
const dlg = page.locator('[role="dialog"]').last();
await dlg.waitFor({ state: 'visible' });

await dlg.getByLabel('Nome completo *').fill(NOME);
await dlg.getByLabel('CPF do aluno *').fill(CPF_ALUNO);
await page.waitForTimeout(500);
await estado(page, 'estado apos Nome + CPF (antes do Proximo)');

await dlg.getByRole('button', { name: 'Próximo' }).click();
await page.waitForTimeout(2500);
await estado(page, 'apos clicar Proximo (so Nome + CPF)');

// agora preenche o resto e tenta de novo
await dlg.getByRole('textbox', { name: 'Data de nascimento', exact: true }).fill('2015-05-10');
await dlg.getByRole('textbox', { name: 'Cidade natal', exact: true }).fill('Borba');

const combos = dlg.locator('[role="combobox"]');
for (const [idx, filtro] of [
  [0, /Feminino|Masculino/],
  [1, /Parda|Branca|Preta|Indígena|Amarela/],
]) {
  await combos.nth(idx).click();
  await page.locator('[role="option"]').first().waitFor({ state: 'visible' });
  const opcoes = await page.locator('[role="option"]').allInnerTexts();
  const alvo = opcoes.find((o) => filtro.test(o));
  await page.locator('[role="option"]').filter({ hasText: alvo }).first().click();
  await page.waitForTimeout(600);
}

await estado(page, 'estado completo da etapa 1');
await dlg.getByRole('button', { name: 'Próximo' }).click();
await page.waitForTimeout(2500);
await estado(page, 'apos 2o Proximo (etapa 1 completa)');

await browser.close();
