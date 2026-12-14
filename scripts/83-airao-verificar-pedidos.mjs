/**
 * Verifica (somente leitura) o estado das abas Rematriculas, Transferencias,
 * Matriculas, Alunos, Responsaveis e Unidades no tenant Novo Airão.
 *
 * Nada é criado, alterado ou excluído.
 */
import { openAuthenticated } from './session.mjs';
import { BASE } from './airao-ui.mjs';

const { browser, page } = await openAuthenticated();

async function ir(page, rota) {
  for (let i = 1; i <= 3; i++) {
    await page.goto(`${BASE}/provider/educacao/${rota}`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2200);
    if (page.url().includes('/login')) continue;
    return;
  }
  throw new Error(`Nao foi possivel abrir ${rota}`);
}

async function listar(rota) {
  await ir(page, rota);
  return page.evaluate(() => {
    const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
    const ths = Array.from(document.querySelectorAll('table thead th')).map((e) => t(e));
    const idx = (re) => ths.findIndex((h) => re.test(h));
    const iP = idx(/protocolo/i);
    const iN = idx(/nome do aluno/i);
    const iS = idx(/status|situa/i);
    const iU = idx(/unidade/i);
    return {
      cabecalho: ths,
      linhas: Array.from(document.querySelectorAll('table tbody tr')).map((tr) => {
        const tds = Array.from(tr.querySelectorAll('td')).map((td) => t(td));
        return {
          protocolo: iP >= 0 ? tds[iP] : null,
          nome: iN >= 0 ? tds[iN] : null,
          unidade: iU >= 0 ? tds[iU] : null,
          status: iS >= 0 ? tds[iS] : null,
        };
      }),
    };
  });
}

for (const rota of ['matriculas', 'rematriculas', 'transferencias', 'alunos', 'responsaveis', 'unidades']) {
  console.log(`\n=== ${rota.toUpperCase()} ===`);
  console.log(JSON.stringify(await listar(rota), null, 1));
}

await browser.close();
