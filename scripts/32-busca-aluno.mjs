/**
 * Etapa 1 dos assistentes: "Localizar aluno".
 *
 * Read-only: digita no campo de busca e duma o que aparece (autocomplete,
 * opcoes, requisicoes). Nao grava nada.
 */
import { openAuthenticated, settle } from './session.mjs';

const BASE = 'https://cnm-borba.sasi.net';

const { browser, page } = await openAuthenticated();

async function dumpResults(dlg) {
  return dlg.evaluate((root) => {
    const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
    const vis = (el) => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
    const pick = (sel) =>
      Array.from(root.querySelectorAll(sel))
        .filter(vis)
        .map((el) => t(el).slice(0, 120));
    return {
      options: pick('[role="option"]'),
      listitems: pick('li'),
      todos: pick('button, a, [role="button"], [role="radio"], [role="checkbox"]'),
      texto: t(root).slice(0, 1200),
    };
  });
}

async function buscar(rota, botao, termo) {
  console.log(`\n\n############ ${rota} — busca "${termo}" ############`);

  const reqs = [];
  const onReq = async (r) => {
    const u = r.url();
    if (u.includes('/rest/v1/edu_alunos') || u.includes('/rpc/')) {
      let body = '';
      try { body = JSON.stringify(r.postData()).slice(0, 400); } catch {}
      reqs.push({ method: r.method(), url: u.slice(0, 400), body });
    }
  };
  page.on('request', onReq);

  await page.goto(`${BASE}/provider/educacao/${rota}`, { waitUntil: 'domcontentloaded' });
  await settle(page, 1500);

  await page.getByRole('button', { name: botao }).first().click();
  const dlg = page.locator('[role="dialog"]').first();
  await dlg.waitFor({ state: 'visible' });

  const campo = dlg.getByPlaceholder('Buscar por nome do aluno');
  await campo.fill(termo);
  await page.waitForTimeout(2500);

  console.log('--- RESULTADO ---');
  console.log(JSON.stringify(await dumpResults(dlg), null, 1));

  await page.screenshot({ path: `qa/screenshots/32-${rota}-busca.png` });

  page.off('request', onReq);
  console.log('--- REQUISICOES DA BUSCA ---');
  console.log(JSON.stringify(reqs, null, 1));
}

await buscar('rematriculas', 'Nova rematrícula', 'QA');
await buscar('transferencias', 'Nova transferência', 'QA');

await browser.close();
