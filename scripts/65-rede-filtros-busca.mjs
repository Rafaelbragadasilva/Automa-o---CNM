/**
 * Formato das linhas e comportamento de busca/filtro nas abas Unidades,
 * Alunos e Responsaveis.
 *
 * Read-only.
 */
import { openAuthenticated, settle, login } from './session.mjs';

const BASE = 'https://cnm-borba.sasi.net';
const ALUNO = process.env.ALUNO_QA || '';
const UNIDADE = process.env.UNIDADE_QA || '';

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

async function linhas(page) {
  return page.evaluate(() => {
    const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
    return Array.from(document.querySelectorAll('table tbody tr')).map((tr) => t(tr));
  });
}

async function paginacao(page) {
  return page.evaluate(() => {
    const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
    const d = Array.from(document.querySelectorAll('div')).find((x) => /Mostrando/.test(t(x)) && t(x).length < 80);
    return d ? t(d) : '';
  });
}

// ---------- ALUNOS: busca ----------
await ir(page, 'alunos');
await page.getByPlaceholder('Buscar por nome do aluno').fill(ALUNO);
await page.waitForTimeout(2500);
console.log('\n--- ALUNOS: busca ---');
console.log(JSON.stringify(await linhas(page), null, 1));
console.log('paginacao:', await paginacao(page));

// ---------- ALUNOS: filtro por unidade ----------
await ir(page, 'alunos');
await page.getByRole('button', { name: 'Filtro avançado' }).click();
await page.waitForTimeout(900);
const dlg = page.locator('[role="dialog"]').last();
const cbUnidade = dlg.locator('[role="combobox"]').first();
await cbUnidade.click();
await page.locator('[role="option"]').first().waitFor({ state: 'visible' });
const opcoesUnidade = await page.locator('[role="option"]').allInnerTexts();
console.log('\n--- ALUNOS: opcoes de unidade no filtro ---');
console.log(JSON.stringify(opcoesUnidade, null, 1));

const alvo = opcoesUnidade.find((o) => o.includes(UNIDADE)) ?? opcoesUnidade[0];
await page.locator('[role="option"]').filter({ hasText: alvo }).first().click();
await page.waitForTimeout(400);
await dlg.getByRole('button', { name: 'Aplicar' }).click();
await page.waitForTimeout(2000);
console.log('--- ALUNOS: apos filtro (', alvo, ') ---');
console.log(JSON.stringify(await linhas(page), null, 1));
console.log('paginacao:', await paginacao(page));
console.log('unidades visiveis na tabela:', JSON.stringify(
  await page.evaluate(() => {
    const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
    const idx = Array.from(document.querySelectorAll('table thead th')).findIndex((h) => /unidade/i.test(t(h)));
    if (idx < 0) return null;
    return [...new Set(Array.from(document.querySelectorAll('table tbody tr')).map((tr) => t(tr.querySelectorAll('td')[idx] ?? '')))];
  })
));
await page.screenshot({ path: 'qa/screenshots/65-alunos-filtro-unidade.png' });

// ---------- UNIDADES: busca e filtro ----------
await ir(page, 'unidades');
await page.getByPlaceholder('Buscar unidade').fill('QA AUTO');
await page.waitForTimeout(2500);
console.log('\n--- UNIDADES: busca "QA AUTO" ---');
console.log(JSON.stringify(await linhas(page), null, 1));
console.log('paginacao:', await paginacao(page));

await ir(page, 'unidades');
await page.getByRole('button', { name: 'Filtro avançado' }).click();
await page.waitForTimeout(900);
const dlgU = page.locator('[role="dialog"]').last();
const cbTipo = dlgU.locator('[role="combobox"]').first();
await cbTipo.click();
await page.locator('[role="option"]').first().waitFor({ state: 'visible' });
console.log('\n--- UNIDADES: tipos no filtro ---');
console.log(JSON.stringify(await page.locator('[role="option"]').allInnerTexts(), null, 1));
await page.keyboard.press('Escape');
await page.waitForTimeout(400);
const cbZona = dlgU.locator('[role="combobox"]').nth(1);
await cbZona.click();
await page.locator('[role="option"]').first().waitFor({ state: 'visible' });
console.log('--- UNIDADES: zonas no filtro ---');
console.log(JSON.stringify(await page.locator('[role="option"]').allInnerTexts(), null, 1));

await browser.close();
