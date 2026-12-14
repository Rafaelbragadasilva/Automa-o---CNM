/**
 * Acoes de linha e paineis de detalhe das abas Unidades, Alunos e
 * Responsaveis.
 *
 * Read-only. Nao despeja PII: dos registros reais (alunos e responsaveis
 * cadastrados no ambiente) extrai-se apenas a ESTRUTURA do painel — nomes de
 * aba, botoes, rotulos de campo e contagens. Valores, textos e capturas de
 * tela ficam restritos aos registros "QA AUTO" (dados sinteticos).
 */
import { openAuthenticated, settle } from './session.mjs';

const BASE = 'https://cnm-borba.sasi.net';

const { browser, page } = await openAuthenticated();

/** Atributos da ultima celula da linha, sem texto de registro. */
async function dumpAcoesLinha(page, rotulo) {
  const info = await page.evaluate(() => {
    const tr = document.querySelector('table tbody tr');
    if (!tr) return null;
    const tds = tr.querySelectorAll('td');
    const td = tds[tds.length - 1];
    if (!td) return null;
    const el = td.firstElementChild;
    const mascara = (s) =>
      (s || '')
        .replace(/\d{3}\.?\d{3}\.?\d{3}-?\d{2}/g, 'CPF')
        .replace(/\(\d{2}\)\s*\d{4,5}-?\d{4}/g, 'FONE')
        .replace(/\b[A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]+(\s+[A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]+)+\b/g, 'NOME');
    return {
      tag: el?.tagName.toLowerCase(),
      role: el?.getAttribute('role'),
      aria: mascara(el?.getAttribute('aria-label')),
      title: mascara(el?.getAttribute('title')),
      dataAttrs: Array.from(el?.attributes ?? [])
        .filter((a) => a.name.startsWith('data-'))
        .map((a) => `${a.name}=${mascara(a.value)}`),
      filhos: el ? el.children.length : 0,
    };
  });
  console.log(`\n--- ${rotulo}: acao da linha ---`);
  console.log(JSON.stringify(info, null, 1));
}

/**
 * Estrutura de um painel: abas, botoes, rotulos de campo e contagens.
 * Nenhum valor de registro e lido.
 */
async function dumpEstrutura(page, rotulo) {
  const dlg = page.locator('[role="dialog"]').last();
  await dlg.waitFor({ state: 'visible', timeout: 15000 });
  const info = await dlg.evaluate((el) => {
    const t = (x) => (x.innerText || x.textContent || '').trim().replace(/\s+/g, ' ');
    return {
      abas: Array.from(el.querySelectorAll('[role="tab"]')).map((e) => t(e)).filter(Boolean),
      botoes: Array.from(el.querySelectorAll('button'))
        .map((b) => t(b).slice(0, 40))
        .filter(Boolean),
      rotulos: Array.from(el.querySelectorAll('dt, label, th'))
        .map((e) => t(e))
        .filter((x) => x && x.length < 60)
        .slice(0, 40),
      linhasTabelaInterna: Array.from(el.querySelectorAll('table tbody tr')).length,
      linhasTabelaInternaQA: Array.from(el.querySelectorAll('table tbody tr')).filter((tr) =>
        /QA AUTO/.test(tr.textContent || '')
      ).length,
      campos: Array.from(el.querySelectorAll('input,select,textarea')).map((c) => ({
        type: c.getAttribute('type'),
        rotulo: (c.getAttribute('aria-label') || '').slice(0, 40),
        placeholder: (c.getAttribute('placeholder') || '').slice(0, 40),
      })),
    };
  });
  console.log(`\n=== ${rotulo} ===`);
  console.log(JSON.stringify(info, null, 1));
  return info;
}

// ---------------- UNIDADES ----------------
await page.goto(`${BASE}/provider/educacao/unidades`, { waitUntil: 'domcontentloaded' });
await settle(page, 2500);
console.log('\n\n############ UNIDADES ############');
await dumpAcoesLinha(page, 'unidades');

await page.getByText('EMEF Rio Madeira', { exact: true }).first().click();
await page.waitForTimeout(2000);
await dumpEstrutura(page, 'UNIDADES - ficha da unidade');
await page.keyboard.press('Escape');
await page.waitForTimeout(600);

// ---------------- ALUNOS ----------------
await page.goto(`${BASE}/provider/educacao/alunos`, { waitUntil: 'domcontentloaded' });
await settle(page, 2500);
console.log('\n\n############ ALUNOS ############');
await dumpAcoesLinha(page, 'alunos');

// painel de um aluno QA AUTO (dados sinteticos): dump completo
await page.getByPlaceholder('Buscar por nome do aluno').fill('QA AUTO');
await page.waitForTimeout(2500);
const linhasQA = page.locator('table tbody tr').filter({ hasText: 'QA AUTO' });
console.log('linhas QA AUTO na listagem:', await linhasQA.count());
if ((await linhasQA.count()) > 0) {
  await linhasQA.first().locator('td').first().click();
  await page.waitForTimeout(2200);
  await dumpEstrutura(page, 'ALUNOS - ficha (QA AUTO)');
  await page.screenshot({ path: 'qa/screenshots/56-alunos-ficha-qaauto.png' });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);
}

// ---------------- RESPONSAVEIS ----------------
await page.goto(`${BASE}/provider/educacao/responsaveis`, { waitUntil: 'domcontentloaded' });
await settle(page, 2500);
console.log('\n\n############ RESPONSAVEIS ############');
await dumpAcoesLinha(page, 'responsaveis');

// ficha de responsavel real: so estrutura
await page.locator('table tbody tr').first().locator('td').first().click();
await page.waitForTimeout(2200);
await dumpEstrutura(page, 'RESPONSAVEIS - ficha (estrutura)');

const aba = page.getByRole('tab', { name: /Alunos vinculados/i });
if ((await aba.count()) > 0) {
  await aba.first().click();
  await page.waitForTimeout(1500);
  await dumpEstrutura(page, 'RESPONSAVEIS - aba Alunos vinculados');
}

await browser.close();
