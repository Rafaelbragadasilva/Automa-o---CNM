/**
 * Estrutura dos assistentes de "Nova rematrícula" e "Nova transferência".
 *
 * Read-only: abre os dialogos, dumpha campos/botoes/opcoes e as chamadas de
 * rede feitas na abertura. Nao grava nada.
 */
import { openAuthenticated, settle } from './session.mjs';

const BASE = 'https://cnm-borba.sasi.net';

const { browser, page } = await openAuthenticated();

async function dumpWizard(rota, botao) {
  console.log(`\n\n############ ${rota} ############`);

  const reqs = [];
  const onReq = (r) => {
    const u = r.url();
    if (u.includes('supabase.co') || u.includes('/rpc/') || u.includes('/api/')) {
      reqs.push({ method: r.method(), url: u.replace(/apikey=[^&]+/, 'apikey=<hidden>') });
    }
  };
  page.on('request', onReq);

  await page.goto(`${BASE}/provider/educacao/${rota}`, { waitUntil: 'domcontentloaded' });
  await settle(page, 2000);

  console.log('--- TEXTO DA PAGINA ---');
  console.log((await page.locator('body').innerText()).replace(/\n{2,}/g, '\n').slice(0, 1500));

  console.log('\n--- BOTOES VISIVEIS ---');
  console.log(JSON.stringify(await page.evaluate(() => {
    const vis = (el) => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
    const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
    return Array.from(document.querySelectorAll('button'))
      .filter(vis)
      .map((b) => ({ text: t(b).slice(0, 40), aria: b.getAttribute('aria-label'), disabled: b.disabled }));
  }), null, 1));

  await page.getByRole('button', { name: botao }).first().click();
  await page.waitForTimeout(1500);

  const dlg = page.locator('[role="dialog"]').first();
  await dlg.waitFor({ state: 'visible', timeout: 15000 }).catch(() => undefined);

  console.log('\n--- DIALOGO: TEXTO ---');
  console.log((await dlg.innerText().catch(() => '(sem dialogo)')).slice(0, 2500));

  console.log('\n--- DIALOGO: CAMPOS ---');
  console.log(JSON.stringify(await dlg.evaluate((root) => {
    const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
    const labelOf = (el) => {
      const aria = el.getAttribute('aria-label');
      if (aria) return aria;
      if (el.id) {
        const l = root.querySelector(`label[for="${CSS.escape(el.id)}"]`);
        if (l) return t(l);
      }
      const lbl = el.closest('label');
      if (lbl) return t(lbl);
      const p = el.closest('div');
      if (p) {
        const l = p.querySelector('label');
        if (l) return t(l);
      }
      return null;
    };
    return {
      inputs: Array.from(root.querySelectorAll('input')).map((el) => ({
        label: labelOf(el), type: el.type, placeholder: el.placeholder,
        required: el.required, disabled: el.disabled, value: el.value,
      })),
      textareas: Array.from(root.querySelectorAll('textarea')).map((el) => ({
        label: labelOf(el), placeholder: el.placeholder, required: el.required,
      })),
      selects: Array.from(root.querySelectorAll('select')).map((el) => ({
        label: labelOf(el), disabled: el.disabled,
        options: Array.from(el.options).map((o) => o.text).slice(0, 30),
      })),
      comboboxes: Array.from(root.querySelectorAll('[role="combobox"], [role="listbox"]')).map((el) => ({
        label: labelOf(el), text: t(el).slice(0, 60), disabled: el.getAttribute('aria-disabled') === 'true',
      })),
      botoes: Array.from(root.querySelectorAll('button')).map((b) => ({
        text: t(b).slice(0, 40), aria: b.getAttribute('aria-label'), disabled: b.disabled,
      })),
      radios: Array.from(root.querySelectorAll('[role="radio"], input[type="radio"]')).map((el) => ({
        text: t(el).slice(0, 60), checked: el.getAttribute('aria-checked') || el.checked,
      })),
      tabs: Array.from(root.querySelectorAll('[role="tab"]')).map((el) => t(el).slice(0, 40)),
      steps: Array.from(root.querySelectorAll('[role="tablist"] *, ol li, nav button')).map((el) => t(el).slice(0, 40)).filter(Boolean),
    };
  }), null, 1));

  await page.screenshot({ path: `qa/screenshots/31-${rota}-wizard.png`, fullPage: false });

  page.off('request', onReq);
  console.log('\n--- REQUISICOES NA ABERTURA ---');
  console.log(JSON.stringify(reqs, null, 1));

  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);
}

await dumpWizard('rematriculas', 'Nova rematrícula');
await dumpWizard('transferencias', 'Nova transferência');

await browser.close();
