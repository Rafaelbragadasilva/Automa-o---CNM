/**
 * Etapas restantes dos assistentes de cadastro (Unidades e Alunos) e o
 * dialogo "Vincular" de Responsaveis.
 *
 * Read-only: os assistentes sao percorridos e fechados com "Cancelar".
 * Nada e salvo no ambiente.
 */
import { openAuthenticated, settle } from './session.mjs';

const BASE = 'https://cnm-borba.sasi.net';

/** CPF sintetico com digitos verificadores validos (sem correspondencia real). */
function cpfSintetico() {
  const base = ('1' + String(Date.now() % 100000000).padStart(8, '0')).slice(0, 9);
  const digitos = (n) => base.split('').map(Number);
  let sum = 0;
  digitos().forEach((d, i) => (sum += d * (10 - i)));
  const d1 = sum % 11 < 2 ? 0 : 11 - (sum % 11);
  const comD1 = [...digitos(), d1];
  sum = 0;
  comD1.forEach((d, i) => (sum += d * (11 - i)));
  const d2 = sum % 11 < 2 ? 0 : 11 - (sum % 11);
  return `${base}${d1}${d2}`;
}

const { browser, page } = await openAuthenticated();

/** Roteiro do dialogo: rotulos, controles, botoes e mensagens de erro. */
async function dumpDialogo(page, rotulo) {
  const dlg = page.locator('[role="dialog"]').last();
  await dlg.waitFor({ state: 'visible', timeout: 15000 });
  const info = await dlg.evaluate((el) => {
    const t = (x) => (x.innerText || x.textContent || '').trim().replace(/\s+/g, ' ');
    return {
      rotulos: Array.from(el.querySelectorAll('label'))
        .map((l) => t(l))
        .filter((x) => x && x.length < 60),
      controles: Array.from(
        el.querySelectorAll('input,select,textarea,[role="combobox"]')
      ).map((c) => ({
        type: c.getAttribute('type'),
        placeholder: (c.getAttribute('placeholder') || '').slice(0, 30),
        role: c.getAttribute('role'),
        label: (c.getAttribute('aria-label') || '').slice(0, 30),
        valor: c.getAttribute('type') === 'file' ? 'arquivo' : '',
      })),
      botoes: Array.from(el.querySelectorAll('button'))
        .map((b) => t(b).slice(0, 40))
        .filter(Boolean),
      erros: Array.from(el.querySelectorAll('[role="alert"], .text-destructive'))
        .map((e) => t(e))
        .filter(Boolean),
      texto: t(el).slice(0, 1200),
    };
  });
  console.log(`\n=== ${rotulo} ===`);
  console.log(JSON.stringify(info, null, 1));
  return info;
}

// ================= UNIDADES: assistente de 3 etapas =================
await page.goto(`${BASE}/provider/educacao/unidades`, { waitUntil: 'domcontentloaded' });
await settle(page, 2500);
console.log('\n\n############ UNIDADES - wizard ############');

await page.getByRole('button', { name: 'Adicionar unidade' }).click();
const dlgU = page.locator('[role="dialog"]').last();
await dlgU.waitFor({ state: 'visible' });

// etapa 1 -> 2
await dlgU.getByLabel('Nome *').fill('QA AUTO Unidade Exploratoria');
await dlgU.getByRole('button', { name: 'Próximo' }).click();
await page.waitForTimeout(1500);
await dumpDialogo(page, 'UNIDADES - etapa 2 (endereco)');

// etapa 2 -> 3
await dlgU.getByRole('button', { name: 'Próximo' }).click();
await page.waitForTimeout(1500);
await dumpDialogo(page, 'UNIDADES - etapa 3 (turmas e vagas)');

// fecha sem salvar
await dlgU.getByRole('button', { name: 'Cancelar' }).first().click();
await page.waitForTimeout(1200);

// ================= ALUNOS: assistente de 5 etapas =================
await page.goto(`${BASE}/provider/educacao/alunos`, { waitUntil: 'domcontentloaded' });
await settle(page, 2500);
console.log('\n\n############ ALUNOS - wizard ############');

await page.getByRole('button', { name: 'Cadastrar aluno' }).click();
const dlgA = page.locator('[role="dialog"]').last();
await dlgA.waitFor({ state: 'visible' });

// etapa 1 (pessoal): preenche o minimo para avancar
await dlgA.getByLabel('Nome completo *').fill('QA AUTO Aluno Exploratorio');
await dlgA.getByLabel('CPF do aluno *').fill(cpfSintetico());
await dlgA.getByRole('button', { name: 'Próximo' }).click();
await page.waitForTimeout(1500);
await dumpDialogo(page, 'ALUNOS - etapa 2 (responsavel)');

// etapa 2 -> 3
await dlgA.getByRole('button', { name: 'Próximo' }).click();
await page.waitForTimeout(1500);
await dumpDialogo(page, 'ALUNOS - etapa 3 (endereco)');

// etapa 3 -> 4
await dlgA.getByRole('button', { name: 'Próximo' }).click();
await page.waitForTimeout(1500);
await dumpDialogo(page, 'ALUNOS - etapa 4 (matricula)');

// etapa 4 -> 5
await dlgA.getByRole('button', { name: 'Próximo' }).click();
await page.waitForTimeout(1500);
await dumpDialogo(page, 'ALUNOS - etapa 5 (beneficios)');

await dlgA.getByRole('button', { name: 'Cancelar' }).first().click();
await page.waitForTimeout(1200);

// ================= RESPONSAVEIS: dialogo Vincular =================
await page.goto(`${BASE}/provider/educacao/responsaveis`, { waitUntil: 'domcontentloaded' });
await settle(page, 2500);
console.log('\n\n############ RESPONSAVEIS - vincular ############');

await page.locator('table tbody tr').first().locator('td').first().click();
await page.waitForTimeout(2000);
const ficha = page.locator('[role="dialog"]').last();
await ficha.getByRole('tab', { name: /Alunos vinculados/i }).click();
await page.waitForTimeout(1200);

const vincular = ficha.getByRole('button', { name: 'Vincular' }).first();
if (await vincular.count()) {
  await vincular.click();
  await page.waitForTimeout(1500);
  await dumpDialogo(page, 'RESPONSAVEIS - dialogo Vincular');
}

await browser.close();
