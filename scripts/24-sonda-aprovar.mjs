import { openAuthenticated, settle } from './session.mjs';

const BASE = 'https://cnm-borba.sasi.net';

const net = [];
const { browser, page } = await openAuthenticated();

page.on('request', (r) => {
  const u = r.url();
  if (/\.(png|jpg|jpeg|svg|gif|woff2?|css|ico)$/.test(u)) return;
  net.push(`${r.method()} ${u.replace('https://cnm-borba.sasi.net', '').split('?')[0]}`);
});

await page.goto(BASE + '/provider/educacao/matriculas', { waitUntil: 'domcontentloaded' });
await settle(page, 2500);

const linha = page.locator('table tbody tr').filter({ hasText: 'QA AUTO Aluno' }).first();
await linha.click();
await page.locator('[role="dialog"]').waitFor({ state: 'visible' });
await page.locator('button[aria-label^="Conferir campo"]').first().waitFor({ state: 'visible' });
await settle(page, 800);

// confirma tudo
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

const snap = () =>
  page.evaluate(() => {
    const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
    const dialogs = Array.from(document.querySelectorAll('[role="dialog"],[role="alertdialog"]'));
    const btns = Array.from(document.querySelectorAll('button')).filter((b) =>
      /Aprovar|Rejeitar|Confirmar|Cancelar/i.test(t(b))
    );
    return {
      dialogos: dialogs.length,
      botoesAcao: btns.map((b) => ({
        texto: t(b).slice(0, 30),
        disabled: b.disabled === true,
        visivel: !!(b.offsetWidth || b.offsetHeight),
      })),
      toasts: Array.from(
        document.querySelectorAll('[role="status"],[role="alert"],[data-sonner-toast],[data-state="open"][class*="toast"]')
      )
        .map((e) => t(e))
        .filter(Boolean),
      // algum overlay bloqueando?
      overlayout: Array.from(document.querySelectorAll('*'))
        .filter(
          (el) =>
            /fixed|absolute/.test(el.getAttribute('class') || '') &&
            el.children.length === 0 &&
            (el.offsetWidth ?? 0) > window.innerWidth * 0.9
        )
        .map((el) => ({ cls: (el.getAttribute('class') || '').slice(0, 80), z: getComputedStyle(el).zIndex })),
      textoAcao: (() => {
        const el = Array.from(document.querySelectorAll('button')).find((b) => /Aprovar matr/i.test(b.innerText));
        if (!el) return '(sem botao)';
        const r = el.getBoundingClientRect();
        const topo = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return {
          rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
          noTopo: topo ? (topo.getAttribute('aria-label') || topo.tagName + ':' + (topo.innerText || '').slice(0, 30)) : null,
          ehProprio: topo === el,
        };
      })(),
    };
  });

console.log('=== ANTES DO CLIQUE ===');
console.log(JSON.stringify(await snap(), null, 1));

net.length = 0;
const aprovar = page.getByRole('button', { name: 'Aprovar matrícula' });
await aprovar.click();
await page.waitForTimeout(3000);

console.log('\n=== DEPOIS DO CLIQUE ===');
console.log(JSON.stringify(await snap(), null, 1));

console.log('\n=== NET ===');
console.log([...new Set(net)].join('\n') || '(nenhuma)');

await browser.close();
