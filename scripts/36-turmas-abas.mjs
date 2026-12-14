/**
 * Aba "Turmas e vagas" da unidade e formulario de nova turma.
 *
 * Read-only: abre as turmas, duma a estrutura e o formulario. Nao cria nada.
 */
import { openAuthenticated, settle } from './session.mjs';

const BASE = 'https://cnm-borba.sasi.net';

const { browser, page } = await openAuthenticated();

const reqs = [];
page.on('request', (r) => {
  if (r.url().includes('/rest/v1/edu_turmas')) reqs.push(r.url());
});

await page.goto(`${BASE}/provider/educacao/unidades`, { waitUntil: 'domcontentloaded' });
await settle(page, 2000);

await page.getByText('EMEF Rio Madeira', { exact: true }).first().click();
await page.waitForTimeout(1500);

const abaTurmas = page.locator('button, [role="tab"]').filter({ hasText: 'Turmas e vagas' }).first();
await abaTurmas.click();
await page.waitForTimeout(2500);

console.log('--- TEXTO DA ABA TURMAS ---');
console.log((await page.locator('body').innerText()).replace(/\n{2,}/g, '\n').slice(0, 2000));

console.log('\n--- BOTOES ---');
console.log(JSON.stringify(await page.evaluate(() =>
  Array.from(document.querySelectorAll('button'))
    .filter((b) => b.offsetWidth || b.offsetHeight)
    .map((b) => (b.innerText || b.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 45))
), null, 1));

console.log('\n--- REQUISICOES edu_turmas ---');
console.log(JSON.stringify(reqs, null, 1));

await page.screenshot({ path: 'qa/screenshots/36-turmas-e-vagas.png' });

// abre o formulario de nova turma, se existir
const nova = page.getByRole('button', { name: /Nova turma|Adicionar turma|Criar turma/i }).first();
if (await nova.count()) {
  await nova.click();
  await page.waitForTimeout(1200);
  const dlg = page.locator('[role="dialog"]').last();
  console.log('\n--- FORMULARIO NOVA TURMA: TEXTO ---');
  console.log((await dlg.innerText().catch(() => '(sem dialogo)')).slice(0, 1200));

  console.log('\n--- FORMULARIO NOVA TURMA: CAMPOS ---');
  console.log(JSON.stringify(await dlg.evaluate((r) => {
    const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
    const labelOf = (el) => {
      const aria = el.getAttribute('aria-label');
      if (aria) return aria;
      if (el.id) { const l = r.querySelector(`label[for="${CSS.escape(el.id)}"]`); if (l) return t(l); }
      const lbl = el.closest('label'); if (lbl) return t(lbl);
      const p = el.closest('div'); if (p) { const l = p.querySelector('label'); if (l) return t(l); }
      return null;
    };
    return {
      inputs: Array.from(r.querySelectorAll('input')).map((el) => ({
        label: labelOf(el), type: el.type, placeholder: el.placeholder, required: el.required,
      })),
      selects: Array.from(r.querySelectorAll('select')).map((el) => ({
        label: labelOf(el), options: Array.from(el.options).map((o) => o.text).slice(0, 20),
      })),
      comboboxes: Array.from(r.querySelectorAll('[role="combobox"]')).map((el) => ({
        label: labelOf(el), text: t(el).slice(0, 40),
      })),
      botoes: Array.from(r.querySelectorAll('button')).map((b) => ({
        text: t(b).slice(0, 40), disabled: b.disabled,
      })),
    };
  }), null, 1));

  await page.screenshot({ path: 'qa/screenshots/36-nova-turma.png' });
}

await browser.close();
