/**
 * Cadastro de uma unidade "QA AUTO" pelo assistente de 3 etapas, do inicio
 * ao "Concluir", com captura das chamadas de API e do resultado na listagem.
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

/** Estrutura de um dialogo. */
async function dump(page, rotulo) {
  const dlg = page.locator('[role="dialog"]').last();
  await dlg.waitFor({ state: 'visible', timeout: 15000 });
  const info = await dlg.evaluate((el) => {
    const t = (x) => (x.innerText || x.textContent || '').trim().replace(/\s+/g, ' ');
    return {
      rotulos: Array.from(el.querySelectorAll('label')).map((l) => t(l)).filter(Boolean),
      controles: Array.from(el.querySelectorAll('input,select,textarea,[role="combobox"]')).map((c) => ({
        type: c.getAttribute('type'),
        placeholder: (c.getAttribute('placeholder') || '').slice(0, 30),
        role: c.getAttribute('role'),
      })),
      botoes: Array.from(el.querySelectorAll('button')).map((b) => t(b).slice(0, 40)).filter(Boolean),
      texto: t(el).slice(0, 900),
    };
  });
  console.log(`\n=== ${rotulo} ===`);
  console.log(JSON.stringify(info, null, 1));
  return info;
}

console.log(`NOME DA UNIDADE: ${NOME}`);

await page.goto(`${BASE}/provider/educacao/unidades`, { waitUntil: 'domcontentloaded' });
await settle(page, 2500);

await page.getByRole('button', { name: 'Adicionar unidade' }).click();
const dlg = page.locator('[role="dialog"]').last();
await dlg.waitFor({ state: 'visible' });

// ---------- etapa 1: informacao ----------
await dlg.getByLabel('Nome *').fill(NOME);
await dlg.getByLabel('Código INEP').fill(String(10000000 + (Date.now() % 9000000)));

// Tipo (EMEF) e Zona (Urbana) ja vem preenchidos por padrao
const combos = dlg.locator('[role="combobox"]');
console.log('comboboxes na etapa 1:', await combos.count());
console.log('texto dos combos:', JSON.stringify(await combos.allInnerTexts()));

await dlg.getByLabel('Diretor responsável').fill('QA AUTO Diretor');
await dlg.getByLabel('E-mail institucional').fill('qa.unidade@example.invalid');

await dlg.getByRole('button', { name: 'Próximo' }).click();
await page.waitForTimeout(1500);

// ---------- etapa 2: endereco ----------
await dump(page, 'UNIDADE - etapa 2');

// "CEP" tambem casa com o botao "Buscar endereco pelo CEP": usa textbox exato
const cep = dlg.getByRole('textbox', { name: 'CEP', exact: true });
await cep.fill('69200-000');
await page.waitForTimeout(2000); // busca por CEP pode preencher o resto
await cep.blur();
await page.waitForTimeout(800);

await dlg.getByRole('textbox', { name: 'Rua', exact: true }).fill('Rua QA AUTO');
await dlg.getByRole('textbox', { name: 'Número', exact: true }).fill('123');
await dlg.getByRole('textbox', { name: 'Complemento', exact: true }).fill('QA AUTO');

await dlg.getByRole('button', { name: 'Próximo' }).click();
await page.waitForTimeout(1500);

// ---------- etapa 3: turmas e vagas ----------
await dump(page, 'UNIDADE - etapa 3');

const anoTurmas = dlg.getByLabel('Ano letivo das turmas *');
await anoTurmas.fill('2027');
await page.waitForTimeout(500);

await dlg.getByRole('button', { name: 'Adicionar série' }).click();
await page.waitForTimeout(1200);
await dump(page, 'UNIDADE - dialogo Adicionar serie');

await browser.close();
console.log('\n--- chamadas de API ---');
console.log(JSON.stringify(chamadas, null, 1));
