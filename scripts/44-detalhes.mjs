/**
 * Painel de detalhe de uma rematrícula e de uma transferência: abas, botoes
 * e seções disponíveis.
 *
 * Read-only. Mascara CPF e nomes que nao sejam da automacao.
 */
import { openAuthenticated, settle } from './session.mjs';

const BASE = 'https://cnm-borba.sasi.net';

const { browser, page } = await openAuthenticated();

async function detalhar(rota, seletorLinha) {
  console.log(`\n\n############ ${rota} — detalhe ############`);

  await page.goto(`${BASE}/provider/educacao/${rota}`, { waitUntil: 'domcontentloaded' });
  await settle(page, 2000);

  const linha = page.locator('table tbody tr').nth(seletorLinha);
  await linha.click();
  await page.waitForTimeout(2000);

  const dlg = page.locator('[role="dialog"]').last();
  const texto = await dlg.innerText().catch(() => '(sem dialogo)');

  // mascara CPF
  console.log(
    texto
      .replace(/\d{3}\.\d{3}\.\d{3}-\d{2}/g, 'CPF(omitido)')
      .replace(/\d{11}/g, 'CPF(omitido)')
      .slice(0, 3000)
  );

  console.log('\n--- ABAS ---');
  console.log(JSON.stringify(await dlg.locator('[role="tab"]').allInnerTexts()));

  console.log('\n--- BOTOES ---');
  console.log(JSON.stringify(await dlg.evaluate((r) =>
    Array.from(r.querySelectorAll('button'))
      .filter((b) => b.offsetWidth || b.offsetHeight)
      .map((b) => ({
        text: (b.innerText || b.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 45),
        aria: b.getAttribute('aria-label'),
        disabled: b.disabled,
      }))
  ), null, 1));

  await page.screenshot({ path: `qa/screenshots/44-${rota}-detalhe.png` });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(700);
}

// rematrícula criada pela automacao
await detalhar('rematriculas', 0);
// transferencia preexistente
await detalhar('transferencias', 0);

await browser.close();
