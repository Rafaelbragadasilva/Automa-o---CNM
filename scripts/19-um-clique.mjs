import { mkdirSync } from 'node:fs';
import { openAuthenticated, settle } from './session.mjs';

mkdirSync('qa/screenshots', { recursive: true });

const BASE = 'https://cnm-borba.sasi.net';

const { browser, page } = await openAuthenticated();
await page.goto(BASE + '/provider/educacao/matriculas', { waitUntil: 'domcontentloaded' });
await settle(page, 2500);

const linha = page.locator('table tbody tr').filter({ hasText: 'QA AUTO Aluno' }).first();
await linha.click();
await settle(page, 1500);
const det = page.locator('[role="dialog"]');

const dump = async (tag) => {
  const d = await page.evaluate(() => {
    const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
    const vis = (el) => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
    const dialogs = Array.from(document.querySelectorAll('[role="dialog"]'));
    const last = dialogs[dialogs.length - 1];
    return {
      qtdDialogos: dialogs.length,
      // popover/menu/content que pode ter aberto
      popovers: Array.from(
        document.querySelectorAll('[role="menu"],[role="listbox"],[data-radix-popper-content-wrapper],[role="tooltip"]')
      )
        .filter(vis)
        .map((el) => t(el).slice(0, 300)),
      // todos os botoes de conferencia/divergencia com estado
      botoesConferencia: Array.from(document.querySelectorAll('button[aria-label]'))
        .filter((el) => /campo|diverg.ncia|confer/i.test(el.getAttribute('aria-label')))
        .map((el) => ({
          aria: el.getAttribute('aria-label'),
          pressed: el.getAttribute('aria-pressed'),
          dataState: el.getAttribute('data-state'),
          checked: el.getAttribute('aria-checked'),
          cls: (el.getAttribute('class') || '').slice(0, 60),
        })),
      contadores: t(last).match(/\d+ conferidos \d+ diverg.ncias \d+ pendentes/)?.[0] ?? null,
      mensagem: t(last).match(/\d+ campo\(s\) obrigat.rio\(s\) sem conferir/)?.[0] ?? null,
      // texto do bloco de estado dos campos
      textoUltimo: t(last).slice(0, 400),
    };
  });
  console.log(`\n===== ${tag} =====`);
  console.log(JSON.stringify(d, null, 1));
  await page.screenshot({ path: `qa/screenshots/${tag}.png`, fullPage: true });
  return d;
};

await dump('19a-antes');

// clica UM botao "Conferir campo"
const alvo = page.locator('button[aria-label^="Conferir campo"]').first();
console.log('\n>>> alvo:', await alvo.getAttribute('aria-label'));
await alvo.click();
await page.waitForTimeout(800);
await dump('19b-depois-de-um-clique');

// se abriu um popover com opcoes, clica "Conferir"/"Confirmar"
const pop = page.locator('[role="menu"],[role="listbox"]').last();
if (await pop.count()) {
  const txt = await pop.innerText();
  console.log('\n>>> conteudo do popover:', txt.slice(0, 300));
  const confirm = pop.locator('button,[role="menuitem"]').filter({ hasText: /conferir|confirmar|ok/i }).first();
  if (await confirm.count()) {
    await confirm.click();
    await page.waitForTimeout(800);
    await dump('19c-apos-confirmar-popover');
  }
}

await browser.close();
