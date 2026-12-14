/**
 * Listagens de Rematrículas, Transferências e Matrículas: colunas, protocolos
 * e status. Sem CPF (dado pessoal, ainda que sintetico).
 *
 * Read-only.
 */
import { openAuthenticated, settle } from './session.mjs';

const BASE = 'https://cnm-borba.sasi.net';

const { browser, page } = await openAuthenticated();

for (const rota of ['rematriculas', 'transferencias', 'matriculas']) {
  await page.goto(`${BASE}/provider/educacao/${rota}`, { waitUntil: 'domcontentloaded' });
  await settle(page, 2000);

  const tabela = await page.evaluate(() => {
    const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
    const th = Array.from(document.querySelectorAll('table thead th')).map((e) => t(e));
    const rows = Array.from(document.querySelectorAll('table tbody tr')).map((tr) =>
      Array.from(tr.querySelectorAll('td')).map((td) => t(td))
    );
    // remove a coluna do CPF (indice 1) para nao despejar dado pessoal
    const idxCpf = th.findIndex((h) => /cpf/i.test(h));
    const idxNome = th.findIndex((h) => /nome do aluno/i.test(h));
    // so linhas da automacao (prefixo QA AUTO) sao mostradas com nome; as
    // demais entram apenas como contagem, sem nome nem protocolo.
    const linhasQA = [];
    let outras = 0;
    rows.forEach((r) => {
      const nome = idxNome >= 0 ? r[idxNome] ?? '' : '';
      const linha = idxCpf >= 0 ? r.filter((_, i) => i !== idxCpf) : r;
      if (/QA AUTO/.test(nome)) {
        linhasQA.push(linha);
      } else {
        outras += 1;
      }
    });
    return {
      cabecalho: th.map((h, i) => (i === idxCpf ? 'CPF(omitido)' : h)),
      linhasQA,
      outrasLinhasSemNome: outras,
      total: rows.length,
      paginacao: t(
        Array.from(document.querySelectorAll('div')).find((d) =>
          /Mostrando/.test(t(d)) && t(d).length < 80
        ) || document.createElement('div')
      ),
    };
  });

  console.log(`\n\n############ ${rota} ############`);
  console.log(JSON.stringify(tabela, null, 1));
}

await browser.close();
