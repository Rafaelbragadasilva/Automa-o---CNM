import { mkdirSync } from 'node:fs';
import { openAuthenticated, settle } from './session.mjs';

mkdirSync('qa/screenshots', { recursive: true });

const BASE = 'https://cnm-borba.sasi.net';

const net = [];
const { browser, page } = await openAuthenticated();

page.on('request', (r) => {
  const u = r.url();
  if (/\.(png|jpg|jpeg|svg|gif|woff2?|css|ico)$/.test(u)) return;
  net.push(`${r.method()} ${u.replace('https://cnm-borba.sasi.net', '').replace('https://gwrklbvzuhyaslkgxoxh.supabase.co', '[sb]').split('?')[0]}`);
});

await page.goto(BASE + '/provider/educacao/matriculas', { waitUntil: 'domcontentloaded' });
await settle(page, 2500);

// estado atual da lista (apenas protocolo + status, sem PII)
const lista = await page.evaluate(() => {
  const t = (el) => (el.innerText || '').trim().replace(/\s+/g, ' ');
  return Array.from(document.querySelectorAll('table tbody tr')).map((tr) => {
    const c = Array.from(tr.querySelectorAll('td')).map((td) => t(td));
    return { protocolo: c[0], status: c[c.length - 1] };
  });
});
console.log('=== LISTA ATUAL ===');
console.log(JSON.stringify(lista, null, 1));

const linha = page.locator('table tbody tr').filter({ hasText: 'QA AUTO Aluno' }).first();
await linha.click();
await page.locator('[role="dialog"]').waitFor({ state: 'visible' });
await page.locator('button[aria-label^="Conferir campo"]').first().waitFor({ state: 'visible' });
await settle(page, 800);

// confirma tudo
for (let round = 1; round <= 5; round++) {
  const pend = await page.evaluate(() =>
    Array.from(document.querySelectorAll('button[aria-label^="Conferir campo"]'))
      .filter((b) => b.getAttribute('aria-pressed') !== 'true')
      .map((b) => (b.getAttribute('aria-label') || '').replace('Conferir campo ', ''))
  );
  if (!pend.length) break;
  console.log(`rodada ${round}: pendentes ->`, pend.join(', '));
  for (const c of pend) {
    await page.locator(`button[aria-label="Conferir campo ${c}"]`).first().click();
    await page.waitForTimeout(250);
  }
  await settle(page, 700);
}

const aprovar = page.locator('[role="dialog"] button').filter({ hasText: /Aprovar matr/i }).first();
console.log('\naprovar disabled?', await aprovar.isDisabled());

net.length = 0;
await aprovar.click();
await settle(page, 3000);

console.log('\n=== NET AO APROVAR ===');
console.log([...new Set(net)].join('\n') || '(nenhuma)');

console.log('\n=== TOASTS ===');
console.log(
  JSON.stringify(
    await page.evaluate(() =>
      Array.from(document.querySelectorAll('[role="status"],[role="alert"],[data-sonner-toast]'))
        .map((e) => (e.innerText || '').trim().replace(/\s+/g, ' '))
        .filter(Boolean)
    ),
    null,
    1
  )
);

console.log('\n=== ESTADO APOS APROVAR ===');
console.log(
  await page.evaluate(() => {
    const t = (el) => (el.innerText || '').trim().replace(/\s+/g, ' ');
    const d = document.querySelector('[role="dialog"]');
    if (!d) return '(dialogo fechado)';
    return t(d).slice(0, 700);
  })
);

await page.screenshot({ path: 'qa/screenshots/22-apos-aprovar.png', fullPage: true });

// fecha e olha a lista
await page.keyboard.press('Escape');
await settle(page, 1200);
const lista2 = await page.evaluate(() => {
  const t = (el) => (el.innerText || '').trim().replace(/\s+/g, ' ');
  return Array.from(document.querySelectorAll('table tbody tr')).map((tr) => {
    const c = Array.from(tr.querySelectorAll('td')).map((td) => t(td));
    return { protocolo: c[0], status: c[c.length - 1] };
  });
});
console.log('\n=== LISTA APOS APROVAR ===');
console.log(JSON.stringify(lista2, null, 1));

await browser.close();
