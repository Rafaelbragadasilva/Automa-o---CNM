/**
 * Etapas 2 e 3 dos assistentes de rematricula e transferencia.
 *
 * Read-only: escolhe um aluno ja existente, avanca pelas etapas e duma a
 * estrutura. Nao chega a submeter.
 */
import { openAuthenticated, settle } from './session.mjs';

const BASE = 'https://cnm-borba.sasi.net';

const { browser, page } = await openAuthenticated();

const dump = (root) =>
  root.evaluate((r) => {
    const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
    const vis = (el) => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
    const labelOf = (el) => {
      const aria = el.getAttribute('aria-label');
      if (aria) return aria;
      if (el.id) {
        const l = r.querySelector(`label[for="${CSS.escape(el.id)}"]`);
        if (l) return t(l);
      }
      const lbl = el.closest('label');
      if (lbl) return t(lbl);
      const p = el.closest('div');
      if (p) { const l = p.querySelector('label'); if (l) return t(l); }
      return null;
    };
    return {
      texto: t(r).slice(0, 1500),
      inputs: Array.from(r.querySelectorAll('input')).map((el) => ({
        label: labelOf(el), type: el.type, placeholder: el.placeholder,
        required: el.required, disabled: el.disabled, value: el.value, checked: el.checked,
      })),
      textareas: Array.from(r.querySelectorAll('textarea')).map((el) => ({
        label: labelOf(el), placeholder: el.placeholder, required: el.required,
      })),
      selects: Array.from(r.querySelectorAll('select')).map((el) => ({
        label: labelOf(el), disabled: el.disabled,
        options: Array.from(el.options).map((o) => o.text).slice(0, 40),
      })),
      comboboxes: Array.from(r.querySelectorAll('[role="combobox"]')).map((el) => ({
        label: labelOf(el), text: t(el).slice(0, 60),
        disabled: el.getAttribute('aria-disabled') === 'true' || el.disabled === true,
      })),
      botoes: Array.from(r.querySelectorAll('button')).filter(vis).map((b) => ({
        text: t(b).slice(0, 40), aria: b.getAttribute('aria-label'), disabled: b.disabled,
      })),
      itens: Array.from(r.querySelectorAll('li')).filter(vis).map((el) => t(el).slice(0, 120)),
      cards: Array.from(r.querySelectorAll('[role="radio"], [role="checkbox"]')).map((el) => t(el).slice(0, 100)),
    };
  });

async function percorrer(rota, botao) {
  console.log(`\n\n############ ${rota} ############`);

  await page.goto(`${BASE}/provider/educacao/${rota}`, { waitUntil: 'domcontentloaded' });
  await settle(page, 1500);

  await page.getByRole('button', { name: botao }).first().click();
  const dlg = page.locator('[role="dialog"]').first();
  await dlg.waitFor({ state: 'visible' });

  await dlg.getByPlaceholder('Buscar por nome do aluno').fill('QA AUTO Aluno APPROVE');
  await page.waitForTimeout(2000);

  // duma a anatomia do primeiro resultado para saber o que e clicavel
  console.log('--- ANATOMIA DO RESULTADO ---');
  console.log(JSON.stringify(await dlg.evaluate((r) => {
    const li = Array.from(r.querySelectorAll('li')).find((el) => /QA AUTO/.test(el.textContent || ''));
    if (!li) return null;
    return {
      html: li.outerHTML.slice(0, 1200),
      temBotao: !!li.querySelector('button'),
      temRole: li.getAttribute('role'),
      tag: li.tagName,
    };
  }), null, 1));

  const item = dlg.locator('li').filter({ hasText: 'QA AUTO' }).first();
  await item.click();
  await page.waitForTimeout(1500);

  console.log('\n--- ETAPA 2 ---');
  console.log(JSON.stringify(await dump(dlg), null, 1));
  await page.screenshot({ path: `qa/screenshots/33-${rota}-etapa2.png` });

  // avanca para a etapa 3
  const cont = dlg.getByRole('button', { name: 'Continuar' });
  if (await cont.count()) {
    await cont.first().click();
    await page.waitForTimeout(1500);
  }

  console.log('\n--- ETAPA 3 ---');
  console.log(JSON.stringify(await dump(dlg), null, 1));
  await page.screenshot({ path: `qa/screenshots/33-${rota}-etapa3.png` });

  // abre os seletores (combobox) se houver, para ver as opcoes
  const cb = dlg.locator('[role="combobox"]');
  for (let i = 0; i < (await cb.count()); i++) {
    await cb.nth(i).click().catch(() => undefined);
    await page.waitForTimeout(900);
    const opts = await page.locator('[role="option"]').allInnerTexts();
    console.log(`\n--- OPCOES do combobox #${i} ---`);
    console.log(JSON.stringify(opts.slice(0, 30)));
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
  }
}

await percorrer('rematriculas', 'Nova rematrícula');
await percorrer('transferencias', 'Nova transferência');

await browser.close();
