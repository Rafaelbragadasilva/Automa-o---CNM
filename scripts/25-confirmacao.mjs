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

const linha = page.locator('table tbody tr').filter({ hasText: 'QA AUTO Aluno' }).first();
await linha.click();
await page.locator('[role="dialog"]').waitFor({ state: 'visible' });
await page.locator('button[aria-label^="Conferir campo"]').first().waitFor({ state: 'visible' });
await settle(page, 800);

for (let r = 1; r <= 5; r++) {
  const pend = await page.evaluate(() =>
    Array.from(document.querySelectorAll('button[aria-label^="Conferir campo"]'))
      .filter((b) => b.getAttribute('aria-pressed') !== 'true')
      .map((b) => (b.getAttribute('aria-label') || '').replace('Conferir campo ', ''))
  );
  if (!pend.length) break;
  for (const c of pend) {
    await page.locator(`button[aria-label="Conferir campo ${c}"]`).first().click();
    await page.waitForTimeout(250);
  }
  await settle(page, 700);
}

// abre a confirmacao
await page.getByRole('button', { name: 'Aprovar matrícula' }).first().click();
await page.waitForTimeout(800);

const dlgCount = await page.locator('[role="dialog"]').count();
console.log('dialogos abertos:', dlgCount);

const conf = page.locator('[role="dialog"]').last();
console.log('=== TEXTO DO DIALOGO DE CONFIRMACAO ===');
console.log(await conf.innerText());

const campos = await conf.evaluate((el) => {
  const t = (e) => (e.innerText || e.textContent || '').trim().replace(/\s+/g, ' ');
  return {
    labels: Array.from(el.querySelectorAll('label')).map((l) => t(l)),
    inputs: Array.from(el.querySelectorAll('input,textarea,select')).map((i) => ({
      tag: i.tagName.toLowerCase(),
      type: i.getAttribute('type'),
      placeholder: i.getAttribute('placeholder'),
      required: i.required === true,
    })),
    buttons: Array.from(el.querySelectorAll('button')).map((b) => ({
      text: t(b).slice(0, 40),
      disabled: b.disabled === true,
    })),
  };
});
console.log('\n=== ELEMENTOS ===');
console.log(JSON.stringify(campos, null, 1));

await conf.screenshot({ path: 'qa/screenshots/25-confirmacao-aprovar.png' });

// confirma
net.length = 0;
console.log('\n>>> CONFIRMANDO');
await conf.getByRole('button', { name: 'Aprovar matrícula' }).click();
await settle(page, 3000);

console.log('=== NET ===');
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

console.log('\n=== ESTADO ===');
console.log(
  await page.evaluate(() => {
    const t = (el) => (el.innerText || '').trim().replace(/\s+/g, ' ');
    const d = Array.from(document.querySelectorAll('[role="dialog"]'));
    const ultimo = d[d.length - 1];
    return ultimo ? t(ultimo).slice(0, 500) : '(nenhum dialogo)';
  })
);

await page.screenshot({ path: 'qa/screenshots/25-pos-aprovacao.png', fullPage: true });

await page.keyboard.press('Escape');
await settle(page, 1500);

const lista = await page.evaluate(() => {
  const t = (el) => (el.innerText || '').trim().replace(/\s+/g, ' ');
  return Array.from(document.querySelectorAll('table tbody tr')).map((tr) => {
    const c = Array.from(tr.querySelectorAll('td')).map((td) => t(td));
    return { protocolo: c[0], status: c[c.length - 1] };
  });
});
console.log('\n=== LISTA ===');
console.log(JSON.stringify(lista, null, 1));

await browser.close();
