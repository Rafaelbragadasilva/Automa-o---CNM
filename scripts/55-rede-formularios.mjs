/**
 * Formularios e acoes das abas Unidades, Alunos e Responsaveis:
 * campos dos formularios de cadastro, menus de acao da linha e filtros.
 *
 * Read-only: os formularios sao abertos e fechados SEM salvar.
 */
import { openAuthenticated, settle } from './session.mjs';

const BASE = 'https://cnm-borba.sasi.net';

const { browser, page } = await openAuthenticated();

/** Estrutura de um dialogo: labels, inputs, botoes. */
async function dumpDialogo(page, rotulo) {
  const dlg = page.locator('[role="dialog"]').last();
  await dlg.waitFor({ state: 'visible', timeout: 15000 });

  const estrutura = await dlg.evaluate((el) => {
    const t = (x) => (x.innerText || x.textContent || '').trim().replace(/\s+/g, ' ');
    const labels = Array.from(el.querySelectorAll('label')).map((l) => ({
      texto: t(l),
      for: l.getAttribute('for'),
      obrigatorio: /\*/.test(t(l)),
    }));
    const controles = Array.from(
      el.querySelectorAll('input,select,textarea,[role="combobox"],[role="switch"],[role="checkbox"]')
    ).map((c) => ({
      tag: c.tagName.toLowerCase(),
      type: c.getAttribute('type'),
      name: c.getAttribute('name'),
      placeholder: c.getAttribute('placeholder'),
      aria: c.getAttribute('aria-label'),
      role: c.getAttribute('role'),
      valor: c.getAttribute('type') === 'password' ? '***' : (c.value ?? ''),
    }));
    const botoes = Array.from(el.querySelectorAll('button')).map((b) => ({
      texto: t(b).slice(0, 40),
      type: b.getAttribute('type'),
      aria: b.getAttribute('aria-label'),
    }));
    const texto = t(el);
    return { labels, controles, botoes, texto: texto.slice(0, 1500) };
  });

  console.log(`\n\n=== ${rotulo} ===`);
  console.log(JSON.stringify(estrutura, null, 1));
  return estrutura;
}

// ---------------- UNIDADES ----------------
await page.goto(`${BASE}/provider/educacao/unidades`, { waitUntil: 'domcontentloaded' });
await settle(page, 2500);

console.log('\n\n############ UNIDADES ############');

// menu de acoes da linha
const acoes = page.locator('table tbody tr').first().locator('button');
console.log('botoes na linha 1:', await acoes.count());
if ((await acoes.count()) > 0) {
  await acoes.last().click();
  await page.waitForTimeout(900);
  const menu = await page.evaluate(() => {
    const t = (x) => (x.innerText || x.textContent || '').trim().replace(/\s+/g, ' ');
    const itens = Array.from(
      document.querySelectorAll('[role="menu"],[role="menuitem"],[data-radix-menu-content] *')
    )
      .filter((e) => t(e) && t(e).length < 40)
      .map((e) => ({ role: e.getAttribute('role'), texto: t(e) }));
    return itens;
  });
  console.log('--- menu da linha ---');
  console.log(JSON.stringify(menu, null, 1));
  await page.screenshot({ path: 'qa/screenshots/55-unidades-menu-linha.png' });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
}

// filtro avancado
await page.getByRole('button', { name: 'Filtro avançado' }).click();
await dumpDialogo(page, 'UNIDADES - filtro avancado');
await page.screenshot({ path: 'qa/screenshots/55-unidades-filtro.png' });
await page.keyboard.press('Escape');
await page.waitForTimeout(500);

// formulario de cadastro
await page.getByRole('button', { name: 'Adicionar unidade' }).click();
await dumpDialogo(page, 'UNIDADES - adicionar unidade');
await page.screenshot({ path: 'qa/screenshots/55-unidades-form.png', fullPage: true });
await page.keyboard.press('Escape');
await page.waitForTimeout(500);

// ---------------- ALUNOS ----------------
await page.goto(`${BASE}/provider/educacao/alunos`, { waitUntil: 'domcontentloaded' });
await settle(page, 2500);

console.log('\n\n############ ALUNOS ############');

const acoesAluno = page.locator('table tbody tr').first().locator('button');
console.log('botoes na linha 1:', await acoesAluno.count());
if ((await acoesAluno.count()) > 0) {
  await acoesAluno.last().click();
  await page.waitForTimeout(900);
  const menu = await page.evaluate(() => {
    const t = (x) => (x.innerText || x.textContent || '').trim().replace(/\s+/g, ' ');
    return Array.from(document.querySelectorAll('[role="menuitem"],[data-radix-menu-content] *'))
      .filter((e) => t(e) && t(e).length < 40)
      .map((e) => ({ role: e.getAttribute('role'), texto: t(e) }));
  });
  console.log('--- menu da linha ---');
  console.log(JSON.stringify(menu, null, 1));
  await page.screenshot({ path: 'qa/screenshots/55-alunos-menu-linha.png' });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
}

await page.getByRole('button', { name: 'Filtro avançado' }).click();
await dumpDialogo(page, 'ALUNOS - filtro avancado');
await page.screenshot({ path: 'qa/screenshots/55-alunos-filtro.png' });
await page.keyboard.press('Escape');
await page.waitForTimeout(500);

await page.getByRole('button', { name: 'Cadastrar aluno' }).click();
await dumpDialogo(page, 'ALUNOS - cadastrar aluno');
await page.screenshot({ path: 'qa/screenshots/55-alunos-form.png', fullPage: true });
await page.keyboard.press('Escape');
await page.waitForTimeout(500);

// ---------------- RESPONSAVEIS ----------------
await page.goto(`${BASE}/provider/educacao/responsaveis`, { waitUntil: 'domcontentloaded' });
await settle(page, 2500);

console.log('\n\n############ RESPONSAVEIS ############');

const acoesResp = page.locator('table tbody tr').first().locator('button');
console.log('botoes na linha 1:', await acoesResp.count());
if ((await acoesResp.count()) > 0) {
  await acoesResp.last().click();
  await page.waitForTimeout(900);
  const menu = await page.evaluate(() => {
    const t = (x) => (x.innerText || x.textContent || '').trim().replace(/\s+/g, ' ');
    return Array.from(document.querySelectorAll('[role="menuitem"],[data-radix-menu-content] *'))
      .filter((e) => t(e) && t(e).length < 40)
      .map((e) => ({ role: e.getAttribute('role'), texto: t(e) }));
  });
  console.log('--- menu da linha ---');
  console.log(JSON.stringify(menu, null, 1));
  await page.screenshot({ path: 'qa/screenshots/55-responsaveis-menu-linha.png' });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
}

await page.getByRole('button', { name: 'Cadastrar responsável' }).click();
await dumpDialogo(page, 'RESPONSAVEIS - cadastrar responsavel');
await page.screenshot({ path: 'qa/screenshots/55-responsaveis-form.png', fullPage: true });
await page.keyboard.press('Escape');
await page.waitForTimeout(500);

await browser.close();
