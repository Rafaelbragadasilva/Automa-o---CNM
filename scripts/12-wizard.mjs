import { mkdirSync, writeFileSync } from 'node:fs';
import { openAuthenticated, settle } from './session.mjs';

mkdirSync('qa/screenshots', { recursive: true });
mkdirSync('qa/dumps', { recursive: true });

const BASE = 'https://cnm-borba.sasi.net';

/**
 * Extrai APENAS a estrutura do dialogo aberto (labels/campos/botoes).
 * Nao inclui valores preenchidos nem linhas de listagem, para nao persistir PII real.
 */
const dialogStructure = () =>
  page.evaluate(() => {
    const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
    const vis = (el) => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
    const dlg = document.querySelector('[role="dialog"]');
    if (!dlg) return null;
    const scope = (sel) => Array.from(dlg.querySelectorAll(sel)).filter(vis);
    return {
      title: t(dlg.querySelector('h1,h2,h3,[role="heading"]') || dlg).slice(0, 120),
      labels: scope('label').map((el) => ({ for: el.getAttribute('for'), text: t(el).slice(0, 60) })),
      fields: scope('input,select,textarea,[role="combobox"],[role="radio"],[role="checkbox"],[role="switch"]').map((el) => ({
        tag: el.tagName.toLowerCase(),
        type: el.getAttribute('type'),
        name: el.getAttribute('name'),
        id: el.id,
        role: el.getAttribute('role'),
        placeholder: el.getAttribute('placeholder'),
        aria: el.getAttribute('aria-label'),
        required:
          el.getAttribute('aria-required') === 'true' ||
          el.required === true ||
          (el.id && dlg.querySelector(`label[for="${el.id}"]`)?.textContent?.includes('*')),
        disabled: el.disabled === true || el.getAttribute('aria-disabled') === 'true',
        options: el.tagName === 'SELECT' ? Array.from(el.options).map((o) => o.text.trim()) : undefined,
      })),
      buttons: scope('button').map((el) => ({
        text: t(el).slice(0, 50),
        disabled: el.disabled === true || el.getAttribute('aria-disabled') === 'true',
      })),
      stepText: t(dlg).replace(/\s+/g, ' ').slice(0, 400),
    };
  });

const { browser, page } = await openAuthenticated();
await page.goto(BASE + '/provider/educacao/matriculas', { waitUntil: 'domcontentloaded' });
await settle(page, 2500);

const netlog = [];
page.on('request', (r) => {
  const u = r.url();
  if (u.includes('/rest/v1/') || u.includes('/api/')) {
    netlog.push(`${r.method()} ${u.replace(BASE, '').replace('https://gwrklbvzuhyaslkgxoxh.supabase.co', '[sb]')}`);
  }
});

// debug: quais botoes existem de fato
const btnTexts = await page.evaluate(() =>
  Array.from(document.querySelectorAll('button'))
    .filter((el) => el.offsetWidth || el.offsetHeight || el.getClientRects().length)
    .map((el) => ({
      text: (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' '),
      aria: el.getAttribute('aria-label'),
      title: el.getAttribute('title'),
      disabled: el.disabled === true,
    }))
);
console.log('BOTOES NA PAGINA:', JSON.stringify(btnTexts, null, 1));

const novaBtn = page
  .locator('button')
  .filter({ hasText: /Nova solicita/i })
  .first();
await novaBtn.click();
await settle(page, 1500);

const dlg = page.locator('[role="dialog"]');
await dlg.screenshot({ path: 'qa/screenshots/12a-wizard-passo1.png' });

const s1 = await dialogStructure();
console.log('=== TITULO ===', s1?.title);
console.log('=== TEXTO (primeiros 400) ===\n' + s1?.stepText);
console.log('=== LABELS ===\n' + s1?.labels.map((l) => `${l.text}${l.for ? ' -> ' + l.for : ''}`).join('\n'));
console.log('=== FIELDS ===\n' + s1?.fields.map((f) => JSON.stringify(f)).join('\n'));
console.log('=== BOTOES ===\n' + s1?.buttons.map((b) => `${b.text}${b.disabled ? ' [desabilitado]' : ''}`).join(' | '));

writeFileSync('qa/dumps/12a-wizard-passo1.json', JSON.stringify(s1, null, 2));

// Avancar com etapa 1 vazia -> deve bloquear e mostrar mensagens
console.log('\n>>> Avançar com etapa 1 vazia (deve bloquear)');
netlog.length = 0;
const next = page.getByRole('button', { name: /Avançar|Continuar|Próximo|Next/i }).first();
if (await next.count()) {
  await next.click();
  await settle(page, 1200);
  const msgs = await page.evaluate(() => {
    const t = (el) => (el.innerText || '').trim();
    return Array.from(document.querySelectorAll('[role="alert"],[data-slot="form-message"],p,span'))
      .map((el) => t(el))
      .filter((s) => s && s.length < 120 && /(obrigat|inform|preencha|selecione|digite|informe|inválid|invalid)/i.test(s));
  });
  console.log('MENSAGENS DE VALIDACAO:', JSON.stringify([...new Set(msgs)], null, 1));
  await dlg.screenshot({ path: 'qa/screenshots/12b-wizard-bloqueio.png' });
} else {
  console.log('botao de avanco nao encontrado');
}

console.log('\n=== NET durante validacao ===');
console.log([...new Set(netlog)].join('\n') || '(nenhuma chamada)');

await browser.close();
