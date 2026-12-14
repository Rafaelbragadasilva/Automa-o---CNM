/**
 * Depuracao da pilha de dialogos do painel de detalhe da rematrícula:
 * onde ficam o botao "Aprovar rematrícula" e o "Validar documento".
 *
 * Read-only.
 */
import { openAuthenticated, settle } from './session.mjs';

const BASE = 'https://cnm-borba.sasi.net';

const { browser, page } = await openAuthenticated();

await page.goto(`${BASE}/provider/educacao/rematriculas`, { waitUntil: 'domcontentloaded' });
await settle(page, 2000);

await page.locator('table tbody tr').filter({ hasText: 'QA AUTO' }).first().click();
await page.waitForTimeout(2500);

const pilha = await page.evaluate(() => {
  const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 160);
  const dialogs = Array.from(document.querySelectorAll('[role="dialog"]'));
  return {
    totalDialogs: dialogs.length,
    dialogs: dialogs.map((d, i) => ({
      i,
      texto: t(d),
      botoes: Array.from(d.querySelectorAll('button'))
        .map((b) => (b.innerText || b.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 40))
        .filter(Boolean),
    })),
    botoesAprovar: Array.from(document.querySelectorAll('button'))
      .filter((b) => /aprovar rematr/i.test((b.innerText || '') + (b.getAttribute('aria-label') || '')))
      .map((b) => ({
        texto: (b.innerText || '').trim(),
        aria: b.getAttribute('aria-label'),
        disabled: b.disabled,
        ariaDisabled: b.getAttribute('aria-disabled'),
        dentroDeDialogo: !!b.closest('[role="dialog"]'),
        visivel: !!(b.offsetWidth || b.offsetHeight),
      })),
    botoesValidar: Array.from(document.querySelectorAll('button'))
      .filter((b) => /validar documento/i.test((b.innerText || '') + (b.getAttribute('aria-label') || '')))
      .map((b) => ({
        texto: (b.innerText || '').trim(),
        aria: b.getAttribute('aria-label'),
        disabled: b.disabled,
        visivel: !!(b.offsetWidth || b.offsetHeight),
      })),
    abasDocumento: Array.from(document.querySelectorAll('button'))
      .filter((b) => /certid|cartao|cartão|comprovante|identificacao do responsavel|identificação do responsável/i.test(b.innerText || ''))
      .map((b) => ({
        texto: (b.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 45),
        role: b.getAttribute('role'),
        visivel: !!(b.offsetWidth || b.offsetHeight),
        dentroDeDialogo: !!b.closest('[role="dialog"]'),
      })),
  };
});

console.log(JSON.stringify(pilha, null, 1));
await page.screenshot({ path: 'qa/screenshots/51-debug-detalhe.png', fullPage: false });

await browser.close();
