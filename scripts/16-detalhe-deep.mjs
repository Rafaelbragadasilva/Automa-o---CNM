import { mkdirSync, writeFileSync } from 'node:fs';
import { openAuthenticated, settle } from './session.mjs';

mkdirSync('qa/screenshots', { recursive: true });
mkdirSync('qa/dumps', { recursive: true });

const BASE = 'https://cnm-borba.sasi.net';
const mask = (s) =>
  String(s).replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, '***.***.***-**');

const { browser, page } = await openAuthenticated();
await page.goto(BASE + '/provider/educacao/matriculas', { waitUntil: 'domcontentloaded' });
await settle(page, 2500);

const linha = page.locator('table tbody tr').first();
await linha.click();
await settle(page, 1500);

const dlg = page.locator('[role="dialog"]');

const deep = await page.evaluate(() => {
  const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
  const vis = (el) => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
  const m = (s) => String(s).replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, '***.***.***-**');
  const d = document.querySelector('[role="dialog"]');
  if (!d) return null;
  const all = (sel) => Array.from(d.querySelectorAll(sel)).filter(vis);
  return {
    textoCompleto: m(t(d)),
    checkboxes: all('[role="checkbox"],input[type="checkbox"]').map((el) => ({
      tag: el.tagName.toLowerCase(),
      id: el.id,
      role: el.getAttribute('role'),
      checked: el.getAttribute('aria-checked') === 'true' || el.checked === true,
      disabled: el.disabled === true || el.getAttribute('aria-disabled') === 'true',
      label: m(t(el)),
      rotuloAssociado: el.id ? m(t(d.querySelector(`label[for="${el.id}"]`) || { innerText: '' })) : null,
    })),
    inputs: all('input,textarea,select').map((el) => ({
      tag: el.tagName.toLowerCase(),
      type: el.getAttribute('type'),
      id: el.id,
      placeholder: el.getAttribute('placeholder'),
      value: m(String(el.value || '').slice(0, 60)),
      disabled: el.disabled === true,
    })),
    botoes: all('button').map((el) => ({
      text: m(t(el)).slice(0, 50),
      disabled: el.disabled === true || el.getAttribute('aria-disabled') === 'true',
      aria: el.getAttribute('aria-label'),
    })),
    // campos com texto (pares rotulo/valor)
    pares: Array.from(d.querySelectorAll('*'))
      .filter((el) => el.children.length === 0 && vis(el))
      .map((el) => m(t(el)))
      .filter((s) => s && s.length < 120)
      .slice(0, 120),
  };
});

writeFileSync('qa/dumps/16-detalhe-deep.json', JSON.stringify(deep, null, 2));
console.log('=== TEXTO COMPLETO DO DIALOGO ===');
console.log(deep?.textoCompleto);
console.log('\n=== CHECKBOXES ===');
console.log(JSON.stringify(deep?.checkboxes, null, 1));
console.log('\n=== INPUTS ===');
console.log(JSON.stringify(deep?.inputs, null, 1));
console.log('\n=== BOTOES ===');
console.log(JSON.stringify(deep?.botoes, null, 1));

await dlg.screenshot({ path: 'qa/screenshots/16-detalhe-deep.png' });

// aba Historico
const hist = page.getByRole('tab', { name: 'Histórico' });
if (await hist.count()) {
  await hist.click();
  await settle(page, 1000);
  const h = await page.evaluate(() => {
    const t = (el) => (el.innerText || '').trim().replace(/\s+/g, ' ');
    const m = (s) => String(s).replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, '***.***.***-**');
    const d = document.querySelector('[role="dialog"]');
    return m(t(d));
  });
  console.log('\n=== ABA HISTORICO ===');
  console.log(h);
  await dlg.screenshot({ path: 'qa/screenshots/16-historico.png' });
}

await browser.close();
